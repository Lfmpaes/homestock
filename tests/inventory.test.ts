const assert: typeof import("node:assert/strict") = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("fs") as typeof import("fs");
const { tmpdir } = require("os") as typeof import("os");
const path = require("path") as typeof import("path");
const { describe, test } = require("node:test") as typeof import("node:test");
const Database = require("better-sqlite3") as typeof import("better-sqlite3");
const { addItemStock, adjustItemStock, getOpenShoppingListRows, InventoryMutationError } = require("../lib/inventory.ts") as typeof import("../lib/inventory");
const schemaMigrations = require("../lib/migrations.ts") as typeof import("../lib/migrations");
const { archiveItemType, countImageReferences, ItemMutationError, restoreItemType, updateItemType } = require("../lib/items.ts") as typeof import("../lib/items");

function expect<T>(actual: T) {
  return { toBe: (expected: T) => assert.equal(actual, expected) };
}

const databaseDirectory = mkdtempSync(path.join(tmpdir(), "homestock-inventory-test-"));
process.env.DATABASE_PATH = path.join(databaseDirectory, "homestock.db");

const db = new Database(process.env.DATABASE_PATH);
db.pragma("foreign_keys = ON");
// The real schema, built by the real migrations, so new columns and tables are exercised too.
schemaMigrations.runMigrations(db);
db.exec(`
  INSERT INTO users (username, display_name, password_hash) VALUES ('tester', 'Test User', 'x');
  INSERT INTO categories (name) VALUES ('Food');
  INSERT INTO storage_locations (name) VALUES ('Pantry');
`);

process.on("exit", () => {
  if (db.open) db.close();
  rmSync(databaseDirectory, { recursive: true, force: true });
});

type FixtureOptions = {
  targetQuantity?: number | null;
  defaultLocationId?: number | null;
};

function resetInventory() {
  db.exec(`
    DELETE FROM inventory_movements;
    DELETE FROM inventory_events;
    DELETE FROM shopping_list_items;
    DELETE FROM inventory_batches;
    DELETE FROM product_variants;
    DELETE FROM item_types;
    UPDATE categories SET is_archived = 0;
    UPDATE storage_locations SET is_archived = 0;
  `);
}

function locationId() {
  return (db.prepare("SELECT id FROM storage_locations ORDER BY id LIMIT 1").get() as { id: number }).id;
}

function createItem(options: FixtureOptions = {}) {
  const category = db.prepare("SELECT id FROM categories WHERE parent_category_id IS NULL ORDER BY id LIMIT 1").get() as {
    id: number;
  };
  const defaultLocationId = options.defaultLocationId === undefined ? locationId() : options.defaultLocationId;
  const item = db
    .prepare("INSERT INTO item_types (category_id, name, target_quantity, default_location_id) VALUES (?, ?, ?, ?)")
    .run(category.id, "Milk", options.targetQuantity ?? null, defaultLocationId);

  return { itemTypeId: Number(item.lastInsertRowid), defaultLocationId };
}

function createVariant(itemTypeId: number, preferred = false) {
  const variant = db
    .prepare("INSERT INTO product_variants (item_type_id, commercial_name, preferred) VALUES (?, ?, ?)")
    .run(itemTypeId, preferred ? "Preferred milk" : "Other milk", preferred ? 1 : 0);
  return Number(variant.lastInsertRowid);
}

function createBatch(
  productVariantId: number,
  quantity: number,
  options: { expirationDate?: string | null; unitPrice?: number | null; location?: number | null } = {}
) {
  const batch = db
    .prepare(
      `INSERT INTO inventory_batches (product_variant_id, location_id, quantity, expiration_date, unit_price)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(productVariantId, options.location ?? null, quantity, options.expirationDate ?? null, options.unitPrice ?? null);
  return Number(batch.lastInsertRowid);
}

function totalStock(itemTypeId: number) {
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

describe("transactional stock adjustment", () => {
  test("consumes another active variant when the preferred variant is empty", () => {
    resetInventory();
    const { itemTypeId } = createItem();
    const preferredVariantId = createVariant(itemTypeId, true);
    const stockedVariantId = createVariant(itemTypeId);
    createBatch(preferredVariantId, 0, { expirationDate: "2026-07-01" });
    const stockedBatchId = createBatch(stockedVariantId, 2, { expirationDate: "2026-07-02" });

    const result = adjustItemStock(db, { itemTypeId, delta: -1, reason: "Used at home", userId: null });
    const stockedBatch = db.prepare("SELECT quantity FROM inventory_batches WHERE id = ?").get(stockedBatchId) as {
      quantity: number;
    };
    const movement = db
      .prepare(
        `SELECT product_variant_id as productVariantId, batch_id as batchId, quantity_delta as delta,
                quantity_before as before, quantity_after as after
         FROM inventory_movements`
      )
      .get() as { productVariantId: number; batchId: number; delta: number; before: number; after: number };

    expect(result.before).toBe(2);
    expect(result.after).toBe(1);
    expect(stockedBatch.quantity).toBe(1);
    expect(totalStock(itemTypeId)).toBe(1);
    expect(movement.productVariantId).toBe(stockedVariantId);
    expect(movement.batchId).toBe(stockedBatchId);
    expect(movement.delta).toBe(-1);
    expect(movement.before).toBe(2);
    expect(movement.after).toBe(1);
  });

  test("records each batch allocation with sequential item totals", () => {
    resetInventory();
    const { itemTypeId } = createItem();
    const firstVariantId = createVariant(itemTypeId, true);
    const secondVariantId = createVariant(itemTypeId);
    const firstBatchId = createBatch(firstVariantId, 1, { expirationDate: "2026-07-01" });
    const secondBatchId = createBatch(secondVariantId, 2, { expirationDate: "2026-07-02" });

    adjustItemStock(db, { itemTypeId, delta: -2, reason: "Used at home", userId: null });
    const movements = db
      .prepare(
        `SELECT batch_id as batchId, quantity_delta as delta, quantity_before as before, quantity_after as after
         FROM inventory_movements ORDER BY id`
      )
      .all() as Array<{ batchId: number; delta: number; before: number; after: number }>;

    expect(JSON.stringify(movements)).toBe(
      JSON.stringify([
        { batchId: firstBatchId, delta: -1, before: 3, after: 2 },
        { batchId: secondBatchId, delta: -1, before: 2, after: 1 }
      ])
    );
    expect(totalStock(itemTypeId)).toBe(1);
  });

  test("creates a fresh metadata-free adjustment batch", () => {
    resetInventory();
    const { itemTypeId, defaultLocationId } = createItem();
    const variantId = createVariant(itemTypeId, true);
    const purchaseBatchId = createBatch(variantId, 2, {
      expirationDate: "2026-08-01",
      unitPrice: 4.5,
      location: defaultLocationId
    });

    const result = adjustItemStock(db, { itemTypeId, delta: 1, reason: "Count correction", userId: null });
    const batches = db
      .prepare(
        `SELECT id, quantity, expiration_date as expirationDate, unit_price as unitPrice, location_id as locationId
         FROM inventory_batches ORDER BY id`
      )
      .all() as Array<{
      id: number;
      quantity: number;
      expirationDate: string | null;
      unitPrice: number | null;
      locationId: number | null;
    }>;

    expect(batches.length).toBe(2);
    expect(batches[0]?.id).toBe(purchaseBatchId);
    expect(batches[0]?.quantity).toBe(2);
    expect(batches[1]?.id).toBe(result.allocations[0]?.batchId);
    expect(batches[1]?.quantity).toBe(1);
    expect(batches[1]?.expirationDate).toBe(null);
    expect(batches[1]?.unitPrice).toBe(null);
    expect(batches[1]?.locationId).toBe(defaultLocationId);
  });

  test("rejects insufficient stock without changing batches or movements", () => {
    resetInventory();
    const { itemTypeId } = createItem();
    const variantId = createVariant(itemTypeId, true);
    const batchId = createBatch(variantId, 1);
    let message = "";

    try {
      adjustItemStock(db, { itemTypeId, delta: -2, reason: "Used at home", userId: null });
    } catch (error) {
      if (error instanceof InventoryMutationError) message = error.message;
    }

    const batch = db.prepare("SELECT quantity FROM inventory_batches WHERE id = ?").get(batchId) as { quantity: number };
    const movementCount = (db.prepare("SELECT COUNT(*) as count FROM inventory_movements").get() as { count: number }).count;
    expect(message).toBe("Stock cannot go below zero.");
    expect(batch.quantity).toBe(1);
    expect(movementCount).toBe(0);
  });
});

describe("responsible user on movements", () => {
  function userId() {
    return (db.prepare("SELECT id FROM users ORDER BY id LIMIT 1").get() as { id: number }).id;
  }

  function movementUserIds() {
    return (db.prepare("SELECT user_id as userId FROM inventory_movements ORDER BY id").all() as Array<{ userId: number | null }>).map(
      (row) => row.userId
    );
  }

  test("records the user on quick add, quick consume, and purchase movements", () => {
    resetInventory();
    const { itemTypeId } = createItem();
    createVariant(itemTypeId, true);
    const responsibleUserId = userId();

    adjustItemStock(db, { itemTypeId, delta: 3, reason: "Added by hand", userId: responsibleUserId });
    adjustItemStock(db, { itemTypeId, delta: -1, reason: "Used at home", userId: responsibleUserId });
    addItemStock(db, { itemTypeId, quantity: 2, movementType: "purchase", reason: "Purchase", userId: responsibleUserId });

    expect(movementUserIds().join(",")).toBe(`${responsibleUserId},${responsibleUserId},${responsibleUserId}`);
  });

  test("keeps the movement when its user is deleted", () => {
    resetInventory();
    const { itemTypeId } = createItem();
    createVariant(itemTypeId, true);
    const temporaryUser = Number(db.prepare("INSERT INTO users (username, display_name, password_hash) VALUES ('temporary', 'Temporary', 'x')").run().lastInsertRowid);

    adjustItemStock(db, { itemTypeId, delta: 1, reason: "Added by hand", userId: temporaryUser });
    db.prepare("DELETE FROM users WHERE id = ?").run(temporaryUser);

    expect(movementUserIds()[0]).toBe(null);
    expect((db.prepare("SELECT COUNT(*) as count FROM inventory_movements").get() as { count: number }).count).toBe(1);
  });
});

describe("shopping and purchase stock integrity", () => {
  test("shows actual item stock for a tracked manual shopping row", () => {
    resetInventory();
    const { itemTypeId } = createItem();
    const firstVariantId = createVariant(itemTypeId, true);
    const secondVariantId = createVariant(itemTypeId);
    createBatch(firstVariantId, 1);
    createBatch(secondVariantId, 2);
    const shoppingItem = db
      .prepare("INSERT INTO shopping_list_items (item_type_id, source, requested_quantity) VALUES (?, 'manual', 1)")
      .run(itemTypeId);

    const rows = getOpenShoppingListRows(db) as Array<{ id: number; currentQuantity: number }>;
    const row = rows.find((item) => item.id === Number(shoppingItem.lastInsertRowid));
    expect(row?.currentQuantity).toBe(3);
  });

  test("uses the item default location for a purchase with no explicit location", () => {
    resetInventory();
    const { itemTypeId, defaultLocationId } = createItem();
    createVariant(itemTypeId, true);

    const result = addItemStock(db, {
      itemTypeId,
      quantity: 2,
      locationId: null,
      movementType: "purchase",
      reason: "Purchase",
      userId: null
    });
    const batch = db.prepare("SELECT location_id as locationId FROM inventory_batches WHERE id = ?").get(result.batchId) as {
      locationId: number | null;
    };

    expect(batch.locationId).toBe(defaultLocationId);
  });

  test("records shopping confirmation canonically and uses the default location", () => {
    resetInventory();
    const { itemTypeId, defaultLocationId } = createItem();
    createVariant(itemTypeId, true);
    const shoppingItem = db
      .prepare("INSERT INTO shopping_list_items (item_type_id, source, requested_quantity) VALUES (?, 'manual', 2)")
      .run(itemTypeId);

    const result = addItemStock(db, {
      itemTypeId,
      quantity: 2,
      movementType: "shopping_confirmed",
      reason: "Marked as bought",
      shoppingListItemId: Number(shoppingItem.lastInsertRowid),
      userId: null
    });
    const movement = db.prepare("SELECT movement_type as movementType FROM inventory_movements").get() as {
      movementType: string;
    };
    const listRow = db.prepare("SELECT status FROM shopping_list_items WHERE id = ?").get(shoppingItem.lastInsertRowid) as {
      status: string;
    };

    expect(result.locationId).toBe(defaultLocationId);
    expect(movement.movementType).toBe("shopping_confirmed");
    expect(listRow.status).toBe("purchased");
  });

  test("does not add stock twice when a manual shopping item is confirmed again", () => {
    resetInventory();
    const { itemTypeId } = createItem();
    createVariant(itemTypeId, true);
    const shoppingItemId = Number(
      db
        .prepare("INSERT INTO shopping_list_items (item_type_id, source, requested_quantity) VALUES (?, 'manual', 1)")
        .run(itemTypeId).lastInsertRowid
    );
    const confirmation = {
      itemTypeId,
      quantity: 1,
      movementType: "shopping_confirmed" as const,
      reason: "Marked as bought",
      shoppingListItemId: shoppingItemId,
      userId: null
    };

    addItemStock(db, confirmation);
    let message = "";
    try {
      addItemStock(db, confirmation);
    } catch (error) {
      if (error instanceof InventoryMutationError) message = error.message;
    }

    expect(message).toBe("Shopping list item is no longer open.");
    expect(totalStock(itemTypeId)).toBe(1);
    expect((db.prepare("SELECT COUNT(*) as count FROM inventory_movements").get() as { count: number }).count).toBe(1);
  });

  test("does not add stock twice from the same automatic suggestion", () => {
    resetInventory();
    const { itemTypeId } = createItem({ targetQuantity: 2 });
    createVariant(itemTypeId, true);
    const confirmation = {
      itemTypeId,
      quantity: 2,
      movementType: "shopping_confirmed" as const,
      reason: "Marked as bought",
      shoppingListItemId: -itemTypeId,
      userId: null
    };

    addItemStock(db, confirmation);
    let message = "";
    try {
      addItemStock(db, confirmation);
    } catch (error) {
      if (error instanceof InventoryMutationError) message = error.message;
    }

    expect(message).toBe("Shopping suggestion is no longer current.");
    expect(totalStock(itemTypeId)).toBe(2);
    expect((db.prepare("SELECT COUNT(*) as count FROM inventory_movements").get() as { count: number }).count).toBe(1);
  });
});

describe("item detail mutations", () => {
  test("updates item details without changing stock or history", () => {
    resetInventory();
    const { itemTypeId, defaultLocationId } = createItem({ targetQuantity: 4 });
    const variantId = createVariant(itemTypeId, true);
    createBatch(variantId, 2, { location: defaultLocationId });
    db.prepare("UPDATE item_types SET image_path = '/uploads/old.webp' WHERE id = ?").run(itemTypeId);
    db.prepare("UPDATE product_variants SET image_path = '/uploads/old.webp' WHERE id = ?").run(variantId);

    const categoryId = (db.prepare("SELECT id FROM categories ORDER BY id LIMIT 1").get() as { id: number }).id;
    const result = updateItemType(db, {
      itemTypeId,
      name: "Whole milk",
      categoryId,
      unit: "package",
      targetQuantity: 6,
      minimumQuantity: 2,
      defaultLocationId,
      notes: "Buy weekly",
      imagePath: "/uploads/new.webp",
      userId: 1
    });
    const item = db
      .prepare(
        `SELECT name, control_unit as unit, target_quantity as targetQuantity,
                minimum_quantity as minimumQuantity, image_path as imagePath, notes
         FROM item_types WHERE id = ?`
      )
      .get(itemTypeId) as {
      name: string;
      unit: string;
      targetQuantity: number;
      minimumQuantity: number;
      imagePath: string;
      notes: string;
    };

    expect(result.previousImagePath).toBe("/uploads/old.webp");
    expect(result.imagePath).toBe("/uploads/new.webp");
    expect(item.name).toBe("Whole milk");
    expect(item.unit).toBe("package");
    expect(item.targetQuantity).toBe(6);
    expect(item.minimumQuantity).toBe(2);
    expect(item.imagePath).toBe("/uploads/new.webp");
    expect(item.notes).toBe("Buy weekly");
    expect(totalStock(itemTypeId)).toBe(2);
    expect((db.prepare("SELECT COUNT(*) as count FROM inventory_movements").get() as { count: number }).count).toBe(0);
    expect(countImageReferences(db, "/uploads/old.webp")).toBe(1);
  });

  test("archives and restores an item without deleting stock", () => {
    resetInventory();
    const { itemTypeId } = createItem();
    const variantId = createVariant(itemTypeId, true);
    const batchId = createBatch(variantId, 3);
    db.prepare(
      `INSERT INTO inventory_movements
        (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason)
       VALUES (?, ?, 'initial_stock', 3, 0, 3, 'Starting amount')`
    ).run(variantId, batchId);

    archiveItemType(db, itemTypeId, 1);
    expect((db.prepare("SELECT is_archived as archived FROM item_types WHERE id = ?").get(itemTypeId) as { archived: number }).archived).toBe(1);
    expect(totalStock(itemTypeId)).toBe(3);
    expect((db.prepare("SELECT COUNT(*) as count FROM inventory_movements").get() as { count: number }).count).toBe(1);

    restoreItemType(db, itemTypeId, 1);
    expect((db.prepare("SELECT is_archived as archived FROM item_types WHERE id = ?").get(itemTypeId) as { archived: number }).archived).toBe(0);
    expect(totalStock(itemTypeId)).toBe(3);
  });

  test("prevents restoring an item into an archived category", () => {
    resetInventory();
    const { itemTypeId } = createItem();
    archiveItemType(db, itemTypeId, 1);
    db.prepare("UPDATE categories SET is_archived = 1").run();
    let message = "";

    try {
      restoreItemType(db, itemTypeId, 1);
    } catch (error) {
      if (error instanceof ItemMutationError) message = error.message;
    }

    expect(message).toBe("Choose an active household group.");
    expect((db.prepare("SELECT is_archived as archived FROM item_types WHERE id = ?").get(itemTypeId) as { archived: number }).archived).toBe(1);
  });
});

describe("item creation", () => {
  const { createItem } = require("../lib/items.ts") as typeof import("../lib/items");
  const input = {
    name: "Coffee", categoryId: 1, defaultLocationId: 1, unit: "kg", targetQuantity: 4, minimumQuantity: 1,
    brand: "Bean", commercialName: "Roast", packageSize: "500", packageUnit: "g", imagePath: "/uploads/a.webp",
    notes: "Ground", quantity: 2.5, userId: 1
  };

  function fixture() {
    const database = new Database(":memory:");
    database.pragma("foreign_keys = ON");
    schemaMigrations.runMigrations(database);
    database.exec(`
      INSERT INTO users(username,display_name,password_hash) VALUES ('tester','Test User','x');
      INSERT INTO categories(name,is_archived) VALUES ('Food',0),('Old',1);
      INSERT INTO categories(name,parent_category_id) VALUES ('Child',2);
      INSERT INTO storage_locations(name,is_archived) VALUES ('Pantry',0),('Old',1);
    `);
    return database;
  }

  test("saves the item, preferred product, batch and attributed opening balance together", t => {
    const database = fixture();
    t.after(() => { database.close(); });
    const id = createItem(database, input);
    assert.deepEqual(database.prepare(`
      SELECT i.name,i.category_id,i.control_unit,i.target_quantity,i.minimum_quantity,i.notes,i.default_location_id,
        v.preferred,v.brand,v.commercial_name,v.package_size,v.package_unit,v.image_path,b.quantity,b.location_id,
        m.movement_type,m.quantity_before,m.quantity_delta,m.quantity_after,m.user_id
      FROM item_types i JOIN product_variants v ON v.item_type_id=i.id AND v.image_path=i.image_path
      JOIN inventory_batches b ON b.product_variant_id=v.id
      JOIN inventory_movements m ON m.batch_id=b.id AND m.product_variant_id=v.id WHERE i.id=?
    `).all(id), [{
      name: "Coffee", category_id: 1, control_unit: "kg", target_quantity: 4, minimum_quantity: 1, notes: "Ground",
      default_location_id: 1, preferred: 1, brand: "Bean", commercial_name: "Roast", package_size: "500",
      package_unit: "g", image_path: input.imagePath, quantity: 2.5, location_id: 1, movement_type: "initial_stock",
      quantity_before: 0, quantity_delta: 2.5, quantity_after: 2.5, user_id: 1
    }]);
  });

  test("zero stock still creates a preferred product without a batch or movement", t => {
    const database = fixture();
    t.after(() => { database.close(); });
    const id = createItem(database, { ...input, quantity: 0, defaultLocationId: null });
    assert.deepEqual(database.prepare("SELECT preferred FROM product_variants WHERE item_type_id=?").all(id), [{ preferred: 1 }]);
    assert.equal(database.prepare("SELECT 1 FROM inventory_batches").get(), undefined);
    assert.equal(database.prepare("SELECT 1 FROM inventory_movements").get(), undefined);
  });

  test("rejects inactive or missing references and rolls back when the final movement fails", t => {
    const database = fixture();
    t.after(() => { database.close(); });
    for (const categoryId of [2, 3, 999]) assert.throws(() => createItem(database, { ...input, categoryId }), /active household group/);
    for (const defaultLocationId of [2, 999]) assert.throws(() => createItem(database, { ...input, defaultLocationId }), /active storage spot/);
    for (const quantity of [-1, Number.NaN, Number.POSITIVE_INFINITY, 1.0001]) {
      assert.throws(() => createItem(database, { ...input, quantity }), /Invalid quantity/);
    }
    assert.throws(() => createItem(database, { ...input, userId: 999 }), /FOREIGN KEY/);
    for (const table of ["item_types", "product_variants", "inventory_batches", "inventory_movements"]) {
      assert.equal(database.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get(), 0);
    }
  });
});
