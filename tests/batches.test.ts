// Plain script loaded with node (better-sqlite3 does not run under bun test). Wrapped in a block so its
// names stay out of the global scope shared with the other test scripts during type checking.
{
  const assert = require("node:assert/strict") as typeof import("node:assert/strict");
  const { describe, test } = require("node:test") as typeof import("node:test");
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const batches = require("../lib/batches.ts") as typeof import("../lib/batches");
  const { addItemStock, adjustItemStock, InventoryMutationError, roundQuantity } = require("../lib/inventory.ts") as typeof import("../lib/inventory");
  const { archiveItemType, restoreItemType, updateItemType } = require("../lib/items.ts") as typeof import("../lib/items");
  const { getHistoryEntries } = require("../lib/history.ts") as typeof import("../lib/history");
  const { runMigrations } = require("../lib/migrations.ts") as typeof import("../lib/migrations");
  const { archiveVariant, createVariant, restoreVariant, setPreferredVariant, updateVariant } =
    require("../lib/variants.ts") as typeof import("../lib/variants");

  function expect<T>(actual: T) {
    return { toBe: (expected: T) => assert.equal(actual, expected) };
  }

  // The real schema, built by the real migrations.
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  runMigrations(db);
  db.exec(`
    INSERT INTO users (username, display_name, password_hash) VALUES ('tester', 'Test User', 'x');
    INSERT INTO categories (name, category_key) VALUES ('Food', 'food');
    INSERT INTO storage_locations (name) VALUES ('Pantry'), ('Fridge');
    INSERT INTO storage_locations (name, is_archived) VALUES ('Old shelf', 1);
  `);
  const PANTRY = 1;
  const FRIDGE = 2;
  const OLD_SHELF = 3;
  const USER = 1;

  const noFields = { brand: null, commercialName: null, variantName: null, packageSize: null, packageUnit: null, barcode: null, notes: null };

  function resetInventory() {
    db.exec(`
      DELETE FROM inventory_movements;
      DELETE FROM inventory_events;
      DELETE FROM inventory_batches;
      DELETE FROM product_variants;
      DELETE FROM item_types;
    `);
  }

  function createItem(name = "Milk") {
    const result = db.prepare("INSERT INTO item_types (category_id, name, target_quantity, default_location_id) VALUES (1, ?, 6, ?)").run(name, PANTRY);
    const itemTypeId = Number(result.lastInsertRowid);
    // The usual brand or version every item starts with (preferred), written directly so it records no event.
    db.prepare("INSERT INTO product_variants (item_type_id, commercial_name, preferred) VALUES (?, ?, 1)").run(itemTypeId, name);
    return itemTypeId;
  }

  function usualVariantId(itemTypeId: number) {
    return (db.prepare("SELECT id FROM product_variants WHERE item_type_id = ? AND preferred = 1").get(itemTypeId) as { id: number }).id;
  }

  function newVariant(itemTypeId: number, brand: string) {
    return createVariant(db, { ...noFields, itemTypeId, brand, userId: USER }).id;
  }

  function buy(
    itemTypeId: number,
    quantity: number,
    extra: { productVariantId?: number; locationId?: number; expirationDate?: string; purchaseDate?: string; unitPrice?: number; notes?: string } = {}
  ) {
    return addItemStock(db, {
      itemTypeId,
      quantity,
      movementType: "purchase",
      reason: "Purchase",
      userId: USER,
      locationId: PANTRY,
      ...extra
    });
  }

  function total(itemTypeId: number) {
    return (
      db
        .prepare(
          `SELECT COALESCE(SUM(ib.quantity), 0) as quantity
           FROM product_variants pv JOIN inventory_batches ib ON ib.product_variant_id = pv.id
           WHERE pv.item_type_id = ? AND pv.is_archived = 0`
        )
        .get(itemTypeId) as { quantity: number }
    ).quantity;
  }

  function batchQuantity(batchId: number) {
    return (db.prepare("SELECT quantity FROM inventory_batches WHERE id = ?").get(batchId) as { quantity: number }).quantity;
  }

  type MovementRow = {
    id: number;
    batchId: number;
    type: string;
    delta: number;
    before: number;
    after: number;
    reason: string | null;
    operationId: string | null;
    reverses: number | null;
    userId: number | null;
  };

  function movements() {
    return db
      .prepare(
        `SELECT id, batch_id as batchId, movement_type as type, quantity_delta as delta, quantity_before as before,
                quantity_after as after, reason, operation_id as operationId, reverses_movement_id as reverses, user_id as userId
         FROM inventory_movements ORDER BY id`
      )
      .all() as MovementRow[];
  }

  function movementCount() {
    return movements().length;
  }

  function message(action: () => unknown) {
    try {
      action();
    } catch (error) {
      if (error instanceof InventoryMutationError) return error.message;
      throw error;
    }
    return "no error";
  }

  function events() {
    return db
      .prepare("SELECT event_type as type, details, item_type_id as itemTypeId, product_variant_id as variantId, batch_id as batchId, user_id as userId FROM inventory_events ORDER BY id")
      .all() as Array<{ type: string; details: string; itemTypeId: number; variantId: number | null; batchId: number | null; userId: number | null }>;
  }

  function reverseMovementOk(movementId: number) {
    return batches.reverseMovement(db, { movementId, userId: USER });
  }

  describe("exact amount corrections", () => {
    test("writes a correction movement with delta new minus old and item-level totals", () => {
      resetInventory();
      const itemTypeId = createItem();
      const first = buy(itemTypeId, 5);
      buy(itemTypeId, 2);

      const result = batches.setBatchQuantity(db, { batchId: first.batchId, quantity: 8, reason: "Found more in the back", userId: USER });
      const last = movements().pop()!;

      expect(result.appliedDelta).toBe(3);
      expect(batchQuantity(first.batchId)).toBe(8);
      expect(total(itemTypeId)).toBe(10);
      expect(last.type).toBe("correction");
      expect(last.delta).toBe(3);
      expect(last.before).toBe(7);
      expect(last.after).toBe(10);
      expect(last.reason).toBe("Found more in the back");
      expect(last.userId).toBe(USER);

      batches.setBatchQuantity(db, { batchId: first.batchId, quantity: 0, reason: "Counted again", userId: USER });
      const down = movements().pop()!;
      expect(down.delta).toBe(-8);
      expect(down.before).toBe(10);
      expect(down.after).toBe(2);
      expect(total(itemTypeId)).toBe(2);
    });

    test("requires a reason and a finite non-negative amount, and changes nothing when refused", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 5);
      const before = movementCount();

      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: 4, reason: "  ", userId: USER }))).toBe("Add a reason for this change.");
      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: 4, reason: null, userId: USER }))).toBe("Add a reason for this change.");
      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: -1, reason: "x", userId: USER }))).toBe("The amount must be zero or more.");
      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: Number.NaN, reason: "x", userId: USER }))).toBe("Enter a number for the amount.");
      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: Infinity, reason: "x", userId: USER }))).toBe("Enter a number for the amount.");
      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: 1.0005, reason: "x", userId: USER }))).toBe("Use at most 3 decimal places.");
      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: 5, reason: "x", userId: USER }))).toBe("The amount is already that number.");
      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: 4, reason: "y".repeat(201), userId: USER }))).toBe(
        "Reasons must be 200 characters or fewer."
      );
      expect(message(() => batches.setBatchQuantity(db, { batchId: 9999, quantity: 4, reason: "x", userId: USER }))).toBe("Stock not found.");

      expect(batchQuantity(batchId)).toBe(5);
      expect(movementCount()).toBe(before);
    });
  });

  describe("finished and disposal", () => {
    test("mark as finished consumes the remaining quantity with its own movement type", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 3);
      buy(itemTypeId, 4);

      batches.finishBatch(db, { batchId, userId: USER });
      const last = movements().pop()!;

      expect(batchQuantity(batchId)).toBe(0);
      expect(total(itemTypeId)).toBe(4);
      expect(last.type).toBe("finished");
      expect(last.delta).toBe(-3);
      expect(last.before).toBe(7);
      expect(last.after).toBe(4);
      expect(last.reason).toBe(null);
      expect(message(() => batches.finishBatch(db, { batchId, userId: USER }))).toBe("There is nothing left to finish here.");
    });

    test("discarded and expired are distinct movement types with reasons and a quantity limit", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 5);

      batches.disposeBatchStock(db, { batchId, quantity: 2, kind: "discarded", reason: "Spilled", userId: USER });
      batches.disposeBatchStock(db, { batchId, quantity: 1, kind: "expired", userId: USER });
      const [, discarded, expired] = movements();

      expect(discarded.type).toBe("discarded");
      expect(discarded.delta).toBe(-2);
      expect(discarded.reason).toBe("Spilled");
      expect(expired.type).toBe("expired");
      expect(expired.reason).toBe(null);
      expect(expired.before).toBe(3);
      expect(expired.after).toBe(2);
      expect(batchQuantity(batchId)).toBe(2);

      expect(message(() => batches.disposeBatchStock(db, { batchId, quantity: 3, kind: "discarded", userId: USER }))).toBe(
        "The amount is more than what is in stock here."
      );
      expect(message(() => batches.disposeBatchStock(db, { batchId, quantity: 0, kind: "expired", userId: USER }))).toBe(
        "The amount must be greater than zero."
      );
      expect(message(() => batches.disposeBatchStock(db, { batchId, quantity: Number.NaN, kind: "expired", userId: USER }))).toBe(
        "Enter a number for the amount."
      );
      expect(message(() => batches.disposeBatchStock(db, { batchId, quantity: 1, kind: "stolen" as "expired", userId: USER }))).toBe(
        "Choose thrown away or expired."
      );
      expect(batchQuantity(batchId)).toBe(2);
      expect(movementCount()).toBe(3);
    });
  });

  describe("transfers", () => {
    test("a partial transfer splits into a destination batch with the same metadata and keeps the item total", () => {
      resetInventory();
      const itemTypeId = createItem();
      const variantId = newVariant(itemTypeId, "Farm");
      const source = buy(itemTypeId, 6, {
        productVariantId: variantId,
        expirationDate: "2026-12-01",
        purchaseDate: "2026-11-01",
        unitPrice: 4.5,
        notes: "Weekly shop"
      });

      const result = batches.transferBatchStock(db, { batchId: source.batchId, toLocationId: FRIDGE, quantity: 2, userId: USER });
      const [, out, into] = movements();
      const destination = db
        .prepare(
          `SELECT product_variant_id as variantId, location_id as locationId, quantity, purchase_date as purchaseDate,
                  expiration_date as expirationDate, unit_price as unitPrice, notes
           FROM inventory_batches WHERE id = ?`
        )
        .get(result.destinationBatchId) as Record<string, unknown>;

      expect(result.destinationBatchId === source.batchId).toBe(false);
      expect(batchQuantity(source.batchId)).toBe(4);
      expect(JSON.stringify(destination)).toBe(
        JSON.stringify({
          variantId,
          locationId: FRIDGE,
          quantity: 2,
          purchaseDate: "2026-11-01",
          expirationDate: "2026-12-01",
          unitPrice: 4.5,
          notes: "Weekly shop"
        })
      );
      expect(total(itemTypeId)).toBe(6);
      expect(out.type).toBe("transfer_out");
      expect(out.delta).toBe(-2);
      expect(out.batchId).toBe(source.batchId);
      expect(into.type).toBe("transfer_in");
      expect(into.delta).toBe(2);
      expect(into.batchId).toBe(result.destinationBatchId);
      expect(out.operationId === null).toBe(false);
      expect(out.operationId).toBe(into.operationId);
      // Sequential item totals: 6 -> 4 -> 6.
      expect(out.before).toBe(6);
      expect(out.after).toBe(4);
      expect(into.before).toBe(4);
      expect(into.after).toBe(6);
    });

    test("a whole transfer empties the source, and a later transfer reuses an identical batch at the destination", () => {
      resetInventory();
      const itemTypeId = createItem();
      const source = buy(itemTypeId, 3, { expirationDate: "2026-12-01" });

      const first = batches.transferBatchStock(db, { batchId: source.batchId, toLocationId: FRIDGE, quantity: 3, userId: USER });
      expect(batchQuantity(source.batchId)).toBe(0);
      expect(batchQuantity(first.destinationBatchId)).toBe(3);
      expect(total(itemTypeId)).toBe(3);

      // Move back and forth: the pantry batch is reused instead of piling up empty batches.
      const back = batches.transferBatchStock(db, { batchId: first.destinationBatchId, toLocationId: PANTRY, quantity: 1, userId: USER });
      expect(back.destinationBatchId).toBe(source.batchId);
      expect(batchQuantity(source.batchId)).toBe(1);
      expect(batchQuantity(first.destinationBatchId)).toBe(2);
      expect((db.prepare("SELECT COUNT(*) as count FROM inventory_batches").get() as { count: number }).count).toBe(2);
      expect(total(itemTypeId)).toBe(3);
    });

    test("refuses moves that would create or lose stock", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 3);
      const before = movementCount();

      expect(message(() => batches.transferBatchStock(db, { batchId, toLocationId: FRIDGE, quantity: 4, userId: USER }))).toBe(
        "The amount is more than what is in stock here."
      );
      expect(message(() => batches.transferBatchStock(db, { batchId, toLocationId: FRIDGE, quantity: 0, userId: USER }))).toBe(
        "The amount must be greater than zero."
      );
      expect(message(() => batches.transferBatchStock(db, { batchId, toLocationId: FRIDGE, quantity: -1, userId: USER }))).toBe(
        "The amount must be greater than zero."
      );
      expect(message(() => batches.transferBatchStock(db, { batchId, toLocationId: PANTRY, quantity: 1, userId: USER }))).toBe(
        "Choose a different storage spot."
      );
      expect(message(() => batches.transferBatchStock(db, { batchId, toLocationId: OLD_SHELF, quantity: 1, userId: USER }))).toBe(
        "Choose an active storage spot."
      );
      expect(message(() => batches.transferBatchStock(db, { batchId, toLocationId: 999, quantity: 1, userId: USER }))).toBe("Choose an active storage spot.");

      expect(batchQuantity(batchId)).toBe(3);
      expect(movementCount()).toBe(before);
      expect((db.prepare("SELECT COUNT(*) as count FROM inventory_batches").get() as { count: number }).count).toBe(1);
    });
  });

  describe("reversals", () => {
    test("a single movement is undone by a compensating movement that links to the original", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 5);
      batches.disposeBatchStock(db, { batchId, quantity: 2, kind: "discarded", userId: USER });
      const original = movements()[1];
      const snapshot = JSON.stringify(original);

      reverseMovementOk(original.id);
      const all = movements();
      const reversal = all[2];

      expect(all.length).toBe(3);
      expect(JSON.stringify(all[1])).toBe(snapshot);
      expect(reversal.type).toBe("reversal");
      expect(reversal.delta).toBe(2);
      expect(reversal.reverses).toBe(original.id);
      expect(reversal.before).toBe(3);
      expect(reversal.after).toBe(5);
      expect(reversal.userId).toBe(USER);
      expect(batchQuantity(batchId)).toBe(5);
      expect(total(itemTypeId)).toBe(5);
    });

    test("a movement cannot be undone twice, and an undo cannot itself be undone", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 5);
      batches.finishBatch(db, { batchId, userId: USER });
      const finished = movements()[1];

      reverseMovementOk(finished.id);
      const reversal = movements()[2];

      expect(message(() => reverseMovementOk(finished.id))).toBe("This change was already undone.");
      expect(message(() => reverseMovementOk(reversal.id))).toBe("An undone change cannot be undone again. Record the change again instead.");
      expect(movementCount()).toBe(3);
      expect(batchQuantity(batchId)).toBe(5);
      expect(message(() => reverseMovementOk(9999))).toBe("Change not found.");
    });

    test("the database refuses a second reversal of the same movement", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 5);
      const purchase = movements()[0];
      batches.setBatchQuantity(db, { batchId, quantity: 9, reason: "Recount", userId: USER });
      reverseMovementOk(movements()[1].id);

      const insert = db.prepare(
        `INSERT INTO inventory_movements (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reverses_movement_id)
         VALUES ((SELECT product_variant_id FROM inventory_batches WHERE id = ?), ?, 'reversal', 1, 1, 2, ?)`
      );
      insert.run(batchId, batchId, purchase.id);
      assert.throws(() => insert.run(batchId, batchId, purchase.id));
    });

    test("a transfer is undone as one operation and totals stay unchanged", () => {
      resetInventory();
      const itemTypeId = createItem();
      const source = buy(itemTypeId, 6);
      const transfer = batches.transferBatchStock(db, { batchId: source.batchId, toLocationId: FRIDGE, quantity: 2, userId: USER });

      // One half of a group cannot be undone alone.
      const [, out] = movements();
      expect(message(() => reverseMovementOk(out.id))).toBe("This change is part of a group, so it has to be undone together.");

      const result = batches.reverseOperation(db, { operationId: transfer.operationId, userId: USER });
      const all = movements();
      const reversals = all.slice(3);

      expect(result.reversalIds.length).toBe(2);
      expect(reversals.length).toBe(2);
      expect(reversals[0].type).toBe("reversal");
      expect(reversals[0].reverses).toBe(all[2].id);
      expect(reversals[1].reverses).toBe(all[1].id);
      expect(reversals[0].operationId).toBe(reversals[1].operationId);
      expect(reversals[0].operationId === transfer.operationId).toBe(false);
      expect(batchQuantity(source.batchId)).toBe(6);
      expect(batchQuantity(transfer.destinationBatchId)).toBe(0);
      expect(total(itemTypeId)).toBe(6);
      expect(reversals[0].before).toBe(6);
      expect(reversals[0].after).toBe(4);
      expect(reversals[1].after).toBe(6);

      expect(message(() => batches.reverseOperation(db, { operationId: transfer.operationId, userId: USER }))).toBe("This change was already undone.");
      expect(message(() => batches.reverseOperation(db, { operationId: "missing", userId: USER }))).toBe("Change not found.");
    });

    test("an undo that would take stock below zero is refused and changes nothing", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 3);
      const purchase = movements()[0];
      adjustItemStock(db, { itemTypeId, delta: -2, reason: "Used at home", userId: USER });
      const before = movementCount();

      expect(message(() => reverseMovementOk(purchase.id))).toBe("Some of this stock was already used or moved, so this change cannot be undone.");
      expect(movementCount()).toBe(before);
      expect(batchQuantity(batchId)).toBe(1);
      expect(total(itemTypeId)).toBe(1);
    });

    test("a grouped undo is all or nothing", () => {
      resetInventory();
      const itemTypeId = createItem();
      const source = buy(itemTypeId, 4);
      const transfer = batches.transferBatchStock(db, { batchId: source.batchId, toLocationId: FRIDGE, quantity: 3, userId: USER });
      // Use some of the moved stock, so the destination can no longer give back everything.
      batches.disposeBatchStock(db, { batchId: transfer.destinationBatchId, quantity: 2, kind: "discarded", userId: USER });
      const before = movementCount();

      expect(message(() => batches.reverseOperation(db, { operationId: transfer.operationId, userId: USER }))).toBe(
        "Some of this stock was already used or moved, so this change cannot be undone."
      );
      expect(movementCount()).toBe(before);
      expect(batchQuantity(source.batchId)).toBe(1);
      expect(batchQuantity(transfer.destinationBatchId)).toBe(1);
    });

    test("a quick consumption that spanned batches is undone as one operation", () => {
      resetInventory();
      const itemTypeId = createItem();
      const first = buy(itemTypeId, 1, { expirationDate: "2026-07-01" });
      const second = buy(itemTypeId, 3, { expirationDate: "2026-08-01" });
      adjustItemStock(db, { itemTypeId, delta: -3, reason: "Used at home", userId: USER });
      const consumed = movements().filter((row) => row.type === "quick_consume");

      expect(consumed.length).toBe(2);
      expect(consumed[0].operationId === null).toBe(false);
      expect(consumed[0].operationId).toBe(consumed[1].operationId);
      expect(message(() => reverseMovementOk(consumed[0].id))).toBe("This change is part of a group, so it has to be undone together.");

      batches.reverseOperation(db, { operationId: consumed[0].operationId!, userId: USER });

      expect(batchQuantity(first.batchId)).toBe(1);
      expect(batchQuantity(second.batchId)).toBe(3);
      expect(total(itemTypeId)).toBe(4);
      // Rows are undone newest first with sequential totals: 1 -> 3 -> 4.
      const [secondUndo, firstUndo] = movements().slice(-2);
      expect(secondUndo.before).toBe(1);
      expect(secondUndo.after).toBe(3);
      expect(firstUndo.before).toBe(3);
      expect(firstUndo.after).toBe(4);
    });

    test("an undo that would add stock to an archived brand is refused until it is restored", () => {
      resetInventory();
      const itemTypeId = createItem();
      const keep = newVariant(itemTypeId, "Keep");
      const old = newVariant(itemTypeId, "Old");
      const { batchId } = buy(itemTypeId, 2, { productVariantId: old });
      buy(itemTypeId, 1, { productVariantId: keep });
      batches.finishBatch(db, { batchId, userId: USER });
      const finished = movements().find((row) => row.type === "finished")!;
      archiveVariant(db, itemTypeId, old, USER);
      const before = movementCount();

      expect(message(() => reverseMovementOk(finished.id))).toBe("Restore this brand or version before changing its stock.");
      expect(movementCount()).toBe(before);
      expect(total(itemTypeId)).toBe(1);

      restoreVariant(db, itemTypeId, old, USER);
      reverseMovementOk(finished.id);
      expect(batchQuantity(batchId)).toBe(2);
      expect(total(itemTypeId)).toBe(3);
    });
  });

  describe("archived brands and items", () => {
    test("stock of an archived brand stays readable but cannot be changed", () => {
      resetInventory();
      const itemTypeId = createItem();
      const keep = newVariant(itemTypeId, "Keep");
      const old = newVariant(itemTypeId, "Old");
      const { batchId } = buy(itemTypeId, 1, { productVariantId: old });
      batches.finishBatch(db, { batchId, userId: USER });
      archiveVariant(db, itemTypeId, old, USER);
      buy(itemTypeId, 1, { productVariantId: keep });

      const hidden = batches.getItemBatches(db, itemTypeId);
      const shown = batches.getItemBatches(db, itemTypeId, { includeFinished: true });
      expect(hidden.batches.length).toBe(1);
      expect(hidden.finishedCount).toBe(1);
      expect(shown.batches.length).toBe(2);
      expect(shown.batches[1].variantArchived).toBe(true);

      const restoreFirst = "Restore this brand or version before changing its stock.";
      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: 2, reason: "x", userId: USER }))).toBe(restoreFirst);
      expect(message(() => batches.transferBatchStock(db, { batchId, toLocationId: FRIDGE, quantity: 1, userId: USER }))).toBe(restoreFirst);
      expect(message(() => batches.disposeBatchStock(db, { batchId, quantity: 1, kind: "expired", userId: USER }))).toBe(restoreFirst);
      expect(message(() => batches.updateBatchDetails(db, { batchId, purchaseDate: null, expirationDate: null, unitPrice: null, notes: "n", userId: USER }))).toBe(
        restoreFirst
      );
      expect(batchQuantity(batchId)).toBe(0);
    });

    test("an archived item rejects stock changes", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 2);
      archiveItemType(db, itemTypeId, USER);

      expect(message(() => batches.finishBatch(db, { batchId, userId: USER }))).toBe("Restore this item before changing its stock.");
      restoreItemType(db, itemTypeId, USER);
      batches.finishBatch(db, { batchId, userId: USER });
      expect(total(itemTypeId)).toBe(0);
    });
  });

  describe("batch details", () => {
    test("edits dates, price, and notes as an audit event and never touches quantity or spot", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 3, { expirationDate: "2026-12-01", unitPrice: 4 });
      const movementsBefore = movementCount();

      const result = batches.updateBatchDetails(db, {
        batchId,
        purchaseDate: "2026-11-01",
        expirationDate: "2026-12-15",
        unitPrice: 4.5,
        notes: "  Bought on sale ",
        userId: USER
      });
      const row = db
        .prepare("SELECT quantity, location_id as locationId, purchase_date as purchaseDate, expiration_date as expirationDate, unit_price as unitPrice, notes FROM inventory_batches WHERE id = ?")
        .get(batchId) as Record<string, unknown>;
      const [event] = events();
      const details = JSON.parse(event.details) as { subject: string; changes: Array<{ field: string; from: unknown; to: unknown }> };

      expect(result.changed).toBe(true);
      expect(JSON.stringify(row)).toBe(
        JSON.stringify({ quantity: 3, locationId: PANTRY, purchaseDate: "2026-11-01", expirationDate: "2026-12-15", unitPrice: 4.5, notes: "Bought on sale" })
      );
      expect(movementCount()).toBe(movementsBefore);
      expect(event.type).toBe("batch_updated");
      expect(event.batchId).toBe(batchId);
      expect(event.userId).toBe(USER);
      expect(details.changes.map((change) => change.field).join(",")).toBe("purchaseDate,expirationDate,unitPrice,notes");
      expect(JSON.stringify(details.changes[1])).toBe(JSON.stringify({ field: "expirationDate", from: "2026-12-01", to: "2026-12-15" }));

      // Saving the same values records nothing.
      const again = batches.updateBatchDetails(db, {
        batchId,
        purchaseDate: "2026-11-01",
        expirationDate: "2026-12-15",
        unitPrice: 4.5,
        notes: "Bought on sale",
        userId: USER
      });
      expect(again.changed).toBe(false);
      expect(events().length).toBe(1);
    });

    test("validates dates, price, and notes", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 1);
      const base = { batchId, purchaseDate: null, expirationDate: null, unitPrice: null, notes: null, userId: USER };

      expect(message(() => batches.updateBatchDetails(db, { ...base, expirationDate: "2026-02-31" }))).toBe("Enter a valid expiration date.");
      expect(message(() => batches.updateBatchDetails(db, { ...base, purchaseDate: "tomorrow" }))).toBe("Enter a valid purchase date.");
      expect(message(() => batches.updateBatchDetails(db, { ...base, purchaseDate: "2026-05-02", expirationDate: "2026-05-01" }))).toBe(
        "The expiration date cannot be before the purchase date."
      );
      expect(message(() => batches.updateBatchDetails(db, { ...base, unitPrice: -1 }))).toBe("Price must be zero or more.");
      expect(message(() => batches.updateBatchDetails(db, { ...base, unitPrice: Number.NaN }))).toBe("Price must be zero or more.");
      expect(message(() => batches.updateBatchDetails(db, { ...base, notes: "n".repeat(1001) }))).toBe("Notes must be 1000 characters or fewer.");
      expect(events().length).toBe(0);
    });
  });

  describe("audit events for item and brand changes", () => {
    test("item edits record only the fields that changed, with the responsible user", () => {
      resetInventory();
      const itemTypeId = createItem();
      const input = {
        itemTypeId,
        name: "Milk",
        categoryId: 1,
        unit: "unit",
        targetQuantity: 6,
        minimumQuantity: null,
        defaultLocationId: PANTRY,
        notes: null,
        userId: USER
      };

      updateItemType(db, input);
      expect(events().length).toBe(0);

      updateItemType(db, { ...input, targetQuantity: 8, minimumQuantity: 2, defaultLocationId: FRIDGE, name: "Whole milk" });
      const [event] = events();
      const details = JSON.parse(event.details) as { changes: Array<{ field: string; from: unknown; to: unknown }> };

      expect(event.type).toBe("item_updated");
      expect(event.userId).toBe(USER);
      expect(event.itemTypeId).toBe(itemTypeId);
      expect(JSON.stringify(details.changes)).toBe(
        JSON.stringify([
          { field: "name", from: "Milk", to: "Whole milk" },
          { field: "target", from: 6, to: 8 },
          { field: "minimum", from: null, to: 2 },
          { field: "usualSpot", from: "Pantry", to: "Fridge" }
        ])
      );

      archiveItemType(db, itemTypeId, USER);
      restoreItemType(db, itemTypeId, USER);
      expect(events().map((row) => row.type).join(",")).toBe("item_updated,item_archived,item_restored");
    });

    test("brand and version create, edit, usual choice, archive, and restore are recorded", () => {
      resetInventory();
      const itemTypeId = createItem();
      const usual = usualVariantId(itemTypeId);
      newVariant(itemTypeId, "Farm");
      const second = newVariant(itemTypeId, "Italac");

      updateVariant(db, { ...noFields, itemTypeId, variantId: second, brand: "Italac", variantName: "Lactose free", userId: USER });
      updateVariant(db, { ...noFields, itemTypeId, variantId: second, brand: "Italac", variantName: "Lactose free", userId: USER });
      setPreferredVariant(db, itemTypeId, second, USER);
      setPreferredVariant(db, itemTypeId, second, USER);
      archiveVariant(db, itemTypeId, second, USER);
      restoreVariant(db, itemTypeId, second, USER);

      const recorded = events();
      expect(recorded.map((row) => row.type).join(",")).toBe(
        "variant_created,variant_created,variant_updated,variant_preferred,variant_archived,variant_preferred,variant_restored"
      );
      const update = JSON.parse(recorded[2].details) as { subject: string; changes: Array<{ field: string; from: unknown; to: unknown }> };
      expect(update.subject).toBe("Italac Milk Lactose free");
      expect(JSON.stringify(update.changes)).toBe(JSON.stringify([{ field: "version", from: null, to: "Lactose free" }]));
      // Archiving the usual choice moved it to the oldest active brand, which is recorded as automatic.
      expect(recorded[5].variantId).toBe(usual);
      expect((JSON.parse(recorded[5].details) as { automatic?: boolean }).automatic).toBe(true);
      expect(recorded.every((row) => row.userId === USER && row.itemTypeId === itemTypeId)).toBe(true);
    });
  });

  describe("history entries", () => {
    test("shows stock movements and events together, groups operations, and flags undone entries", () => {
      resetInventory();
      const itemTypeId = createItem();
      const otherItemId = createItem("Rice");
      const source = buy(itemTypeId, 4);
      buy(otherItemId, 1);
      const transfer = batches.transferBatchStock(db, { batchId: source.batchId, toLocationId: FRIDGE, quantity: 2, userId: USER });
      updateItemType(db, {
        itemTypeId,
        name: "Milk",
        categoryId: 1,
        unit: "unit",
        targetQuantity: 9,
        minimumQuantity: null,
        defaultLocationId: PANTRY,
        notes: null,
        userId: USER
      });

      const entries = getHistoryEntries(db);
      // purchase, purchase (other item), transfer (one entry for two rows), event.
      expect(entries.length).toBe(4);
      const group = entries.find((entry) => entry.kind === "movement" && entry.operationId === transfer.operationId);
      expect(group?.kind === "movement" ? group.rows.length : 0).toBe(2);
      expect(group?.kind === "movement" ? group.canUndo : false).toBe(true);
      expect(entries.filter((entry) => entry.kind === "event").length).toBe(1);

      batches.reverseOperation(db, { operationId: transfer.operationId, userId: USER });
      const after = getHistoryEntries(db);
      const original = after.find((entry) => entry.kind === "movement" && entry.operationId === transfer.operationId);
      const undo = after.find((entry) => entry.kind === "movement" && entry.rows[0].movementType === "reversal");
      expect(original?.kind === "movement" ? original.reversed : false).toBe(true);
      expect(original?.kind === "movement" ? original.canUndo : true).toBe(false);
      expect(undo?.kind === "movement" ? undo.canUndo : true).toBe(false);
      expect(undo?.kind === "movement" ? undo.rows[0].reversesType : null).toBe("transfer_in");
      expect(after.length).toBe(5);

      // Item filter and paging count entries, never half an operation.
      expect(getHistoryEntries(db, { itemTypeId: otherItemId }).length).toBe(1);
      expect(getHistoryEntries(db, { itemTypeId }).length).toBe(4);
      const firstPage = getHistoryEntries(db, { itemTypeId, limit: 2 });
      const secondPage = getHistoryEntries(db, { itemTypeId, limit: 2, offset: 2 });
      expect(firstPage.length).toBe(2);
      expect(secondPage.length).toBe(2);
      expect(firstPage.some((entry) => secondPage.some((other) => other.key === entry.key))).toBe(false);
    });
  });

  describe("fractional quantities", () => {
    test("rounding keeps sums exact where plain floating point drifts", () => {
      expect(0.1 + 0.2 === 0.3).toBe(false);
      expect(roundQuantity(0.1 + 0.2)).toBe(0.3);
      expect(roundQuantity(0.3 - 0.1 - 0.2)).toBe(0);

      resetInventory();
      const itemTypeId = createItem();
      const a = buy(itemTypeId, 0.1);
      const b = buy(itemTypeId, 0.2);
      expect(movements()[1].after).toBe(0.3);

      batches.disposeBatchStock(db, { batchId: a.batchId, quantity: 0.1, kind: "discarded", userId: USER });
      batches.setBatchQuantity(db, { batchId: b.batchId, quantity: 0.7, reason: "Weighed", userId: USER });
      const last = movements().pop()!;
      expect(last.delta).toBe(0.5);
      expect(last.after).toBe(0.7);
      expect(total(itemTypeId)).toBe(0.7);
    });
  });

  describe("negative stock prevention", () => {
    test("no new path can leave a batch or an item total below zero", () => {
      resetInventory();
      const itemTypeId = createItem();
      const { batchId } = buy(itemTypeId, 2);

      expect(message(() => batches.disposeBatchStock(db, { batchId, quantity: 3, kind: "discarded", userId: USER }))).toBe(
        "The amount is more than what is in stock here."
      );
      expect(message(() => batches.transferBatchStock(db, { batchId, toLocationId: FRIDGE, quantity: 2.5, userId: USER }))).toBe(
        "The amount is more than what is in stock here."
      );
      expect(message(() => batches.setBatchQuantity(db, { batchId, quantity: -0.5, reason: "x", userId: USER }))).toBe("The amount must be zero or more.");
      // The database itself also refuses negative quantities.
      assert.throws(() => db.prepare("UPDATE inventory_batches SET quantity = -1 WHERE id = ?").run(batchId));
      expect(batchQuantity(batchId)).toBe(2);
      expect(total(itemTypeId)).toBe(2);
    });
  });
}
