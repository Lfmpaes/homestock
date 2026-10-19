// Plain script loaded with node (better-sqlite3 does not run under bun test). Wrapped in a block so its
// names stay out of the global scope shared with the other test scripts during type checking.
{
  const assert = require("node:assert/strict") as typeof import("node:assert/strict");
  const { describe, test } = require("node:test") as typeof import("node:test");
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const { addItemStock, adjustItemStock, InventoryMutationError } = require("../lib/inventory.ts") as typeof import("../lib/inventory");
  const { countImageReferences } = require("../lib/items.ts") as typeof import("../lib/items");
  const { runMigrations } = require("../lib/migrations.ts") as typeof import("../lib/migrations");
  const { archiveVariant, createVariant, restoreVariant, setPreferredVariant, updateVariant, variantLabel, VariantMutationError } =
    require("../lib/variants.ts") as typeof import("../lib/variants");

  function expect<T>(actual: T) {
    return { toBe: (expected: T) => assert.equal(actual, expected) };
  }

  // The real schema, built by the real migrations, so the partial unique index is exercised too.
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  runMigrations(db);
  db.exec(`
    INSERT INTO users (username, display_name, password_hash) VALUES ('tester', 'Test User', 'x');
    INSERT INTO categories (name, category_key) VALUES ('Food', 'food');
    INSERT INTO storage_locations (name) VALUES ('Pantry');
  `);

  const noFields = { brand: null, commercialName: null, variantName: null, packageSize: null, packageUnit: null, barcode: null, notes: null };

  function resetInventory() {
    db.exec(`
      DELETE FROM inventory_movements;
      DELETE FROM inventory_events;
      DELETE FROM shopping_list_items;
      DELETE FROM inventory_batches;
      DELETE FROM product_variants;
      DELETE FROM item_types;
    `);
  }

  function createItem(name = "Milk") {
    const result = db.prepare("INSERT INTO item_types (category_id, name, target_quantity) VALUES (1, ?, 6)").run(name);
    return Number(result.lastInsertRowid);
  }

  function newVariant(itemTypeId: number, brand: string, extra: Partial<typeof noFields> & { preferred?: boolean; imagePath?: string | null } = {}) {
    return createVariant(db, { ...noFields, userId: 1, itemTypeId, brand, ...extra }).id;
  }

  function buy(itemTypeId: number, quantity: number, productVariantId?: number) {
    return addItemStock(db, { itemTypeId, productVariantId, quantity, movementType: "purchase", reason: "Purchase", userId: 1 });
  }

  function preferredIds(itemTypeId: number) {
    return (
      db.prepare("SELECT id FROM product_variants WHERE item_type_id = ? AND preferred = 1 ORDER BY id").all(itemTypeId) as Array<{ id: number }>
    ).map((row) => row.id);
  }

  function activeStock(itemTypeId: number) {
    return (
      db
        .prepare(
          `SELECT COALESCE(SUM(ib.quantity), 0) as quantity
           FROM product_variants pv
           LEFT JOIN inventory_batches ib ON ib.product_variant_id = pv.id
           WHERE pv.item_type_id = ? AND pv.is_archived = 0`
        )
        .get(itemTypeId) as { quantity: number }
    ).quantity;
  }

  function errorMessage(run: () => unknown) {
    try {
      run();
    } catch (error) {
      if (error instanceof VariantMutationError || error instanceof InventoryMutationError) return error.message;
      throw error;
    }
    return "";
  }

  describe("product variants", () => {
    test("the first variant is preferred and later ones are not unless requested", () => {
      resetInventory();
      const itemTypeId = createItem();
      const first = newVariant(itemTypeId, "Piracanjuba");
      const second = newVariant(itemTypeId, "Italac");

      expect(preferredIds(itemTypeId).join()).toBe(String(first));

      const third = newVariant(itemTypeId, "Parmalat", { preferred: true });
      expect(preferredIds(itemTypeId).join()).toBe(String(third));
      expect(second > first).toBe(true);
    });

    test("only one preferred variant exists per item, in code and in the database", () => {
      resetInventory();
      const itemTypeId = createItem();
      const otherItemId = createItem("Rice");
      const first = newVariant(itemTypeId, "Piracanjuba");
      const second = newVariant(itemTypeId, "Italac");
      const otherPreferred = newVariant(otherItemId, "Tio Joao");

      setPreferredVariant(db, itemTypeId, second, 1);
      expect(preferredIds(itemTypeId).join()).toBe(String(second));
      setPreferredVariant(db, itemTypeId, first, 1);
      expect(preferredIds(itemTypeId).join()).toBe(String(first));
      // Preferences are per item type.
      expect(preferredIds(otherItemId).join()).toBe(String(otherPreferred));

      // A direct write cannot create a second preferred variant either.
      assert.throws(() => db.prepare("UPDATE product_variants SET preferred = 1 WHERE id = ?").run(second), /UNIQUE/);
    });

    test("stock of several variants adds up to the item total", () => {
      resetInventory();
      const itemTypeId = createItem();
      const first = newVariant(itemTypeId, "Piracanjuba");
      const second = newVariant(itemTypeId, "Italac");

      const afterFirst = buy(itemTypeId, 2, first);
      const afterSecond = buy(itemTypeId, 3, second);

      expect(afterFirst.after).toBe(2);
      expect(afterSecond.before).toBe(2);
      expect(afterSecond.after).toBe(5);
      expect(activeStock(itemTypeId)).toBe(5);

      adjustItemStock(db, { itemTypeId, delta: -4, reason: "Used at home", userId: 1 });
      expect(activeStock(itemTypeId)).toBe(1);
    });

    test("a purchase goes into the chosen variant and defaults to the preferred one", () => {
      resetInventory();
      const itemTypeId = createItem();
      const preferred = newVariant(itemTypeId, "Piracanjuba");
      const chosen = newVariant(itemTypeId, "Italac");

      const defaulted = buy(itemTypeId, 1);
      const explicit = buy(itemTypeId, 2, chosen);

      expect(defaulted.productVariantId).toBe(preferred);
      expect(explicit.productVariantId).toBe(chosen);
      const movement = db.prepare("SELECT product_variant_id as variantId FROM inventory_movements WHERE batch_id = ?").get(explicit.batchId) as {
        variantId: number;
      };
      expect(movement.variantId).toBe(chosen);
    });

    test("a purchase rejects archived variants and variants of another item", () => {
      resetInventory();
      const itemTypeId = createItem();
      const otherItemId = createItem("Rice");
      newVariant(itemTypeId, "Piracanjuba");
      const archived = newVariant(itemTypeId, "Italac");
      const foreign = newVariant(otherItemId, "Tio Joao");
      archiveVariant(db, itemTypeId, archived, 1);

      expect(errorMessage(() => buy(itemTypeId, 1, archived))).toBe("Choose an active brand or version for this item.");
      expect(errorMessage(() => buy(itemTypeId, 1, foreign))).toBe("Choose an active brand or version for this item.");
      expect((db.prepare("SELECT COUNT(*) as count FROM inventory_batches").get() as { count: number }).count).toBe(0);
    });

    test("a new variant created with a purchase rolls back when the purchase fails", () => {
      resetInventory();
      const itemTypeId = createItem();
      newVariant(itemTypeId, "Piracanjuba");

      const purchaseWithNewVariant = (quantity: number) =>
        db.transaction(() => {
          const id = createVariant(db, { ...noFields, userId: 1, itemTypeId, brand: "Italac", variantName: "Lactose free", preferred: true }).id;
          return buy(itemTypeId, quantity, id);
        })();

      expect(errorMessage(() => purchaseWithNewVariant(0))).toBe("Purchase quantity must be greater than zero.");
      expect((db.prepare("SELECT COUNT(*) as count FROM product_variants").get() as { count: number }).count).toBe(1);

      const result = purchaseWithNewVariant(2);
      expect(preferredIds(itemTypeId).join()).toBe(String(result.productVariantId));
      expect(activeStock(itemTypeId)).toBe(2);
    });

    test("archiving is refused while the variant has stock and keeps item totals unchanged", () => {
      resetInventory();
      const itemTypeId = createItem();
      newVariant(itemTypeId, "Piracanjuba");
      const second = newVariant(itemTypeId, "Italac");
      buy(itemTypeId, 3, second);

      expect(errorMessage(() => archiveVariant(db, itemTypeId, second, 1))).toBe("Use up the stock of this brand or version before archiving it.");
      expect((db.prepare("SELECT is_archived as archived FROM product_variants WHERE id = ?").get(second) as { archived: number }).archived).toBe(0);
      expect(activeStock(itemTypeId)).toBe(3);
    });

    test("archiving keeps batches and movements readable and removes the variant from stock and purchases", () => {
      resetInventory();
      const itemTypeId = createItem();
      const first = newVariant(itemTypeId, "Piracanjuba");
      const second = newVariant(itemTypeId, "Italac");
      const bought = buy(itemTypeId, 2, second);
      adjustItemStock(db, { itemTypeId, delta: -2, reason: "Used at home", userId: 1 });
      expect(activeStock(itemTypeId)).toBe(0);

      archiveVariant(db, itemTypeId, second, 1);

      const history = db
        .prepare(
          `SELECT im.movement_type as type, pv.brand, pv.is_archived as archived
           FROM inventory_movements im JOIN product_variants pv ON pv.id = im.product_variant_id
           ORDER BY im.id`
        )
        .all() as Array<{ type: string; brand: string; archived: number }>;
      expect(history.map((row) => `${row.type}:${row.brand}:${row.archived}`).join()).toBe("purchase:Italac:1,quick_consume:Italac:1");
      const batch = db.prepare("SELECT product_variant_id as variantId, quantity FROM inventory_batches WHERE id = ?").get(bought.batchId) as {
        variantId: number;
        quantity: number;
      };
      expect(batch.variantId).toBe(second);
      expect(batch.quantity).toBe(0);

      // New stock never lands in an archived variant, even through the default path.
      expect(buy(itemTypeId, 1).productVariantId).toBe(first);
    });

    test("the last active variant cannot be archived", () => {
      resetInventory();
      const itemTypeId = createItem();
      const only = newVariant(itemTypeId, "Piracanjuba");

      expect(errorMessage(() => archiveVariant(db, itemTypeId, only, 1))).toBe("Keep at least one active brand or version for this item.");
      expect(preferredIds(itemTypeId).join()).toBe(String(only));
    });

    test("archiving the preferred variant moves the preference to the oldest remaining active variant", () => {
      resetInventory();
      const itemTypeId = createItem();
      const first = newVariant(itemTypeId, "Piracanjuba");
      const second = newVariant(itemTypeId, "Italac");
      const third = newVariant(itemTypeId, "Parmalat", { preferred: true });

      const result = archiveVariant(db, itemTypeId, third, 1);

      expect(result.newPreferredId).toBe(first);
      expect(preferredIds(itemTypeId).join()).toBe(String(first));
      // Archiving a non-preferred variant leaves the preference alone.
      archiveVariant(db, itemTypeId, second, 1);
      expect(preferredIds(itemTypeId).join()).toBe(String(first));
    });

    test("restoring a variant does not take over the preference", () => {
      resetInventory();
      const itemTypeId = createItem();
      const first = newVariant(itemTypeId, "Piracanjuba");
      const second = newVariant(itemTypeId, "Italac");
      archiveVariant(db, itemTypeId, second, 1);

      restoreVariant(db, itemTypeId, second, 1);

      expect((db.prepare("SELECT is_archived as archived, preferred FROM product_variants WHERE id = ?").get(second) as { archived: number }).archived).toBe(0);
      expect(preferredIds(itemTypeId).join()).toBe(String(first));
      expect(buy(itemTypeId, 1, second).productVariantId).toBe(second);
    });

    test("archived variants cannot be edited or made preferred", () => {
      resetInventory();
      const itemTypeId = createItem();
      newVariant(itemTypeId, "Piracanjuba");
      const second = newVariant(itemTypeId, "Italac");
      archiveVariant(db, itemTypeId, second, 1);

      expect(errorMessage(() => updateVariant(db, { ...noFields, userId: 1, itemTypeId, variantId: second, brand: "Other" }))).toBe(
        "Restore this brand or version before editing it."
      );
      expect(errorMessage(() => setPreferredVariant(db, itemTypeId, second, 1))).toBe(
        "Restore this brand or version before making it the usual choice."
      );
    });

    test("variant mutations are scoped to their item", () => {
      resetInventory();
      const itemTypeId = createItem();
      const otherItemId = createItem("Rice");
      newVariant(itemTypeId, "Piracanjuba");
      const foreign = newVariant(otherItemId, "Tio Joao");

      expect(errorMessage(() => archiveVariant(db, itemTypeId, foreign, 1))).toBe("Brand or version not found.");
      expect(errorMessage(() => setPreferredVariant(db, itemTypeId, foreign, 1))).toBe("Brand or version not found.");
    });

    test("details are validated and the name falls back to the item name", () => {
      resetInventory();
      const itemTypeId = createItem("Milk");

      expect(errorMessage(() => createVariant(db, { ...noFields, userId: 1, itemTypeId }))).toBe("Add a brand, name, version, or size.");
      expect(errorMessage(() => createVariant(db, { ...noFields, userId: 1, itemTypeId, brand: "x".repeat(121) }))).toBe(
        "Names and sizes must be 120 characters or fewer."
      );
      expect(errorMessage(() => createVariant(db, { ...noFields, userId: 1, itemTypeId, brand: "A", barcode: "1".repeat(65) }))).toBe(
        "Barcode must be 64 characters or fewer."
      );

      const id = createVariant(db, {
        ...noFields,
        userId: 1,
        itemTypeId,
        variantName: "  Whole  ",
        packageSize: "1",
        packageUnit: "l",
        barcode: " 7891234567895 "
      }).id;
      const row = db
        .prepare(
          `SELECT brand, commercial_name as commercialName, variant_name as variantName, package_size as size, barcode
           FROM product_variants WHERE id = ?`
        )
        .get(id) as { brand: string | null; commercialName: string; variantName: string; size: string; barcode: string };
      expect(row.brand).toBe(null);
      expect(row.commercialName).toBe("Milk");
      expect(row.variantName).toBe("Whole");
      expect(row.barcode).toBe("7891234567895");
      expect(variantLabel({ brand: null, commercialName: "Milk", variantName: "Whole", packageSize: "1", packageUnit: "l" })).toBe("Milk Whole · 1 l");
    });

    test("editing a variant keeps its stock and history, and counts shared image references", () => {
      resetInventory();
      const itemTypeId = createItem();
      db.prepare("UPDATE item_types SET image_path = '/uploads/shared.webp' WHERE id = ?").run(itemTypeId);
      const variantId = newVariant(itemTypeId, "Piracanjuba", { imagePath: "/uploads/shared.webp" });
      buy(itemTypeId, 2, variantId);

      const replaced = updateVariant(db, { ...noFields, userId: 1, itemTypeId, variantId, brand: "Piracanjuba", variantName: "Whole", imagePath: "/uploads/new.webp" });
      expect(replaced.previousImagePath).toBe("/uploads/shared.webp");
      // The item still uses the shared file, so it must not be deleted.
      expect(countImageReferences(db, "/uploads/shared.webp")).toBe(1);
      expect(countImageReferences(db, "/uploads/new.webp")).toBe(1);

      const kept = updateVariant(db, { ...noFields, userId: 1, itemTypeId, variantId, brand: "Piracanjuba" });
      expect(kept.imagePath).toBe("/uploads/new.webp");
      const removed = updateVariant(db, { ...noFields, userId: 1, itemTypeId, variantId, brand: "Piracanjuba", imagePath: null });
      expect(removed.previousImagePath).toBe("/uploads/new.webp");
      expect(countImageReferences(db, "/uploads/new.webp")).toBe(0);
      expect(activeStock(itemTypeId)).toBe(2);
      expect((db.prepare("SELECT COUNT(*) as count FROM inventory_movements").get() as { count: number }).count).toBe(1);
    });

    test("variants cannot be added to an archived item", () => {
      resetInventory();
      const itemTypeId = createItem();
      db.prepare("UPDATE item_types SET is_archived = 1 WHERE id = ?").run(itemTypeId);

      expect(errorMessage(() => newVariant(itemTypeId, "Piracanjuba"))).toBe("Restore this item before changing its brands and sizes.");
    });
  });
}
