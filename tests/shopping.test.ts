// Plain script loaded with node (better-sqlite3 does not run under bun test). Wrapped in a block so its
// names stay out of the global scope shared with the other test scripts during type checking.
{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { describe, test } = require("node:test") as typeof import("node:test");
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const { addItemStock, adjustItemStock, InventoryMutationError } = require("../lib/inventory.ts") as typeof import("../lib/inventory");
  const { toCsv } = require("../lib/csv.ts") as typeof import("../lib/csv");
  const { runMigrations } = require("../lib/migrations.ts") as typeof import("../lib/migrations");
  const shopping = require("../lib/shopping.ts") as typeof import("../lib/shopping");
  const { createVariant } = require("../lib/variants.ts") as typeof import("../lib/variants");
  const {
    addManualItem,
    completeFreeFormItem,
    confirmShoppingItem,
    ensureItemOnList,
    filterShoppingRows,
    getShoppingList,
    groupShoppingRows,
    hideSuggestion,
    parseShoppingView,
    pruneSuggestionState,
    removeManualItem,
    restoreSuggestion,
    setSuggestionQuantity,
    ShoppingMutationError,
    shoppingCategoryOptions,
    shoppingListCsvRows,
    shoppingListText,
    shoppingViewQuery,
    unmarkPurchasedItem,
    updateManualItem
  } = shopping;

  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  runMigrations(db);
  db.exec(`
    INSERT INTO users (username, display_name, password_hash) VALUES ('tester', 'Test User', 'x');
    INSERT INTO categories (name, category_key, sort_order) VALUES ('Food', 'food', 1);
    INSERT INTO categories (name, category_key, sort_order) VALUES ('Cleaning', 'cleaning', 2);
    INSERT INTO categories (name, category_key, parent_category_id, sort_order) VALUES ('Dairy', 'food', 1, 2);
    INSERT INTO storage_locations (name) VALUES ('Pantry');
    INSERT INTO storage_locations (name) VALUES ('Refrigerator');
  `);
  const FOOD = 1;
  const CLEANING = 2;
  const DAIRY = 3;

  const noFields = { userId: null, brand: null, commercialName: null, variantName: null, packageSize: null, packageUnit: null, barcode: null, notes: null };

  function reset() {
    db.exec(`
      DELETE FROM inventory_events;
      DELETE FROM inventory_movements;
      DELETE FROM shopping_list_items;
      DELETE FROM inventory_batches;
      DELETE FROM product_variants;
      DELETE FROM item_types;
    `);
  }

  function createItem(name: string, target: number | null, categoryId = FOOD) {
    const result = db.prepare("INSERT INTO item_types (category_id, name, target_quantity) VALUES (?, ?, ?)").run(categoryId, name, target);
    const id = Number(result.lastInsertRowid);
    createVariant(db, { ...noFields, itemTypeId: id, brand: `${name} Brand`, commercialName: name });
    return id;
  }

  function stock(itemTypeId: number) {
    return (
      db
        .prepare(
          `SELECT COALESCE(SUM(ib.quantity), 0) as quantity FROM inventory_batches ib
           JOIN product_variants pv ON pv.id = ib.product_variant_id WHERE pv.item_type_id = ? AND pv.is_archived = 0`
        )
        .get(itemTypeId) as { quantity: number }
    ).quantity;
  }

  function movementCount() {
    return (db.prepare("SELECT COUNT(*) as count FROM inventory_movements").get() as { count: number }).count;
  }

  function stateRows(status: string) {
    return (db.prepare("SELECT COUNT(*) as count FROM shopping_list_items WHERE status = ?").get(status) as { count: number }).count;
  }

  function listRow(id: number) {
    return db.prepare("SELECT status, item_type_id as itemTypeId, requested_quantity as quantity FROM shopping_list_items WHERE id = ?").get(id) as
      | { status: string; itemTypeId: number | null; quantity: number }
      | undefined;
  }

  function open() {
    return getShoppingList(db).open;
  }

  function buy(itemTypeId: number, quantity: number) {
    return addItemStock(db, { itemTypeId, quantity, movementType: "purchase", reason: "Purchase", userId: 1 });
  }

  function use(itemTypeId: number, quantity: number) {
    return adjustItemStock(db, { itemTypeId, delta: -quantity, reason: "Used at home", userId: 1 });
  }

  function errorOf(action: () => unknown) {
    try {
      action();
    } catch (error) {
      if (error instanceof ShoppingMutationError || error instanceof InventoryMutationError) return error.message;
      throw error;
    }
    return "";
  }

  describe("suggestion generation", () => {
    test("suggests the gap to the target for active items with a target", () => {
      reset();
      const milk = createItem("Milk", 6, DAIRY);
      const rice = createItem("Rice", 4);
      const soap = createItem("Soap", null, CLEANING);
      const flour = createItem("Flour", 2);
      buy(milk, 2);
      buy(rice, 4);
      buy(flour, 5);
      db.prepare("INSERT INTO item_types (category_id, name, target_quantity, is_archived) VALUES (1, 'Old', 9, 1)").run();

      const rows = open();
      assert.deepEqual(
        rows.map((row) => [row.name, row.requestedQuantity, row.id]),
        [["Milk", 4, -milk]]
      );
      assert.ok(!rows.some((row) => row.itemTypeId === soap), "no target means no suggestion");
      assert.equal(rows[0].categoryName, "Dairy");
      assert.equal(rows[0].topCategoryName, "Food");
      assert.equal(rows[0].neededQuantity, 4);
      assert.equal(rows[0].currentQuantity, 2);
      assert.ok(rows[0].preferredProduct?.includes("Milk Brand"));
    });

    test("an open manual entry for the same saved item replaces the suggestion", () => {
      reset();
      const milk = createItem("Milk", 3);
      buy(milk, 1);
      assert.equal(open()[0].requestedQuantity, 2);

      addManualItem(db, { itemTypeId: milk, quantity: 5, notes: "the big pack" });
      const rows = open();
      assert.equal(rows.length, 1);
      assert.equal(rows[0].source, "manual");
      assert.equal(rows[0].requestedQuantity, 5);
      assert.equal(rows[0].notes, "the big pack");
      assert.equal(rows[0].currentQuantity, 1);
    });

    test("suggestions follow stock changes", () => {
      reset();
      const milk = createItem("Milk", 3);
      assert.equal(open()[0].requestedQuantity, 3);
      buy(milk, 3);
      assert.equal(open().length, 0);
      use(milk, 2);
      assert.equal(open()[0].requestedQuantity, 2);
    });
  });

  describe("hide and restore", () => {
    test("hides a suggestion, lists it as hidden, and restores it", () => {
      reset();
      const milk = createItem("Milk", 3);
      hideSuggestion(db, milk);

      const list = getShoppingList(db);
      assert.equal(list.open.length, 0);
      assert.deepEqual(
        list.hidden.map((entry) => [entry.name, entry.neededQuantity]),
        [["Milk", 3]]
      );
      assert.equal(errorOf(() => hideSuggestion(db, milk)), "Shopping suggestion is no longer current.");

      restoreSuggestion(db, milk);
      assert.equal(open().length, 1);
      assert.equal(getShoppingList(db).hidden.length, 0);
      assert.equal(stateRows("hidden"), 0);
    });

    test("a hide ends with the need, so a later need is not hidden", () => {
      reset();
      const milk = createItem("Milk", 3);
      hideSuggestion(db, milk);
      buy(milk, 3);
      pruneSuggestionState(db);
      use(milk, 3);

      assert.equal(open().length, 1);
      assert.equal(getShoppingList(db).hidden.length, 0);
    });

    test("a hidden suggestion cannot be confirmed", () => {
      reset();
      const milk = createItem("Milk", 3);
      hideSuggestion(db, milk);
      const message = errorOf(() => confirmShoppingItem(db, { listId: -milk, itemTypeId: milk, quantity: 3, userId: 1 }));
      assert.equal(message, "Shopping suggestion is no longer current.");
      assert.equal(stock(milk), 0);
    });
  });

  describe("quantity override", () => {
    test("changes the requested quantity of a suggestion and keeps the suggested one", () => {
      reset();
      const milk = createItem("Milk", 3);
      setSuggestionQuantity(db, milk, 5);

      const row = open()[0];
      assert.equal(row.requestedQuantity, 5);
      assert.equal(row.neededQuantity, 3);
      assert.equal(row.isAdjusted, true);

      setSuggestionQuantity(db, milk, 2);
      assert.equal(open()[0].requestedQuantity, 2);
      assert.equal(stateRows("adjusted"), 1);

      setSuggestionQuantity(db, milk, 3);
      assert.equal(open()[0].isAdjusted, false);
      assert.equal(stateRows("adjusted"), 0);
    });

    test("rejects invalid amounts and suggestions that are gone", () => {
      reset();
      const milk = createItem("Milk", 3);
      assert.equal(errorOf(() => setSuggestionQuantity(db, milk, 0)), "Quantity must be greater than zero.");
      buy(milk, 3);
      assert.equal(errorOf(() => setSuggestionQuantity(db, milk, 2)), "Shopping suggestion is no longer current.");
    });

    test("is cleared when the suggestion disappears or is confirmed", () => {
      reset();
      const milk = createItem("Milk", 3);
      setSuggestionQuantity(db, milk, 5);
      buy(milk, 3);
      pruneSuggestionState(db);
      use(milk, 3);
      assert.equal(open()[0].requestedQuantity, 3);

      setSuggestionQuantity(db, milk, 5);
      confirmShoppingItem(db, { listId: -milk, itemTypeId: milk, quantity: 2, expectedQuantity: 5, userId: 1 });
      // Partly bought: the rest is asked for again from the targets, not from the old override.
      const row = open()[0];
      assert.equal(row.requestedQuantity, 1);
      assert.equal(row.isAdjusted, false);
      assert.equal(stateRows("adjusted"), 0);
    });

    test("confirming uses the changed amount and refuses a stale quantity", () => {
      reset();
      const milk = createItem("Milk", 3);
      setSuggestionQuantity(db, milk, 5);

      assert.equal(
        errorOf(() => confirmShoppingItem(db, { listId: -milk, itemTypeId: milk, quantity: 3, expectedQuantity: 3, userId: 1 })),
        "Shopping suggestion is no longer current."
      );
      assert.equal(stock(milk), 0);

      confirmShoppingItem(db, { listId: -milk, itemTypeId: milk, quantity: 5, expectedQuantity: 5, userId: 1 });
      assert.equal(stock(milk), 5);
      assert.equal(open().length, 0);
    });
  });

  describe("adding from the item page", () => {
    test("asks for the suggested amount and never for less than one", () => {
      reset();
      const milk = createItem("Milk", 4);
      buy(milk, 2);
      assert.equal(listRow(ensureItemOnList(db, milk))?.quantity, 2);
      assert.equal(listRow(ensureItemOnList(db, createItem("Salt", null)))?.quantity, 1);
      const rice = createItem("Rice", 1);
      buy(rice, 3);
      assert.equal(listRow(ensureItemOnList(db, rice))?.quantity, 1);
      assert.equal(errorOf(() => ensureItemOnList(db, 999)), "Item not found.");
    });

    test("keeps an amount the household chose for the suggestion", () => {
      reset();
      const milk = createItem("Milk", 4);
      setSuggestionQuantity(db, milk, 6);
      assert.equal(listRow(ensureItemOnList(db, milk))?.quantity, 6);
    });

    test("reuses the open entry, raising its amount but never lowering it", () => {
      reset();
      const milk = createItem("Milk", 4);
      const id = addManualItem(db, { itemTypeId: milk, quantity: 1, notes: "the big pack" });
      assert.equal(ensureItemOnList(db, milk), id);
      assert.equal(listRow(id)?.quantity, 4);
      updateManualItem(db, { id, itemTypeId: milk, quantity: 9, notes: "the big pack" });
      assert.equal(ensureItemOnList(db, milk), id);
      assert.equal(listRow(id)?.quantity, 9);
      assert.equal(open().length, 1);
      assert.equal(open()[0].notes, "the big pack");
      confirmShoppingItem(db, { listId: id, itemTypeId: milk, quantity: 1, userId: 1 });
      assert.notEqual(ensureItemOnList(db, milk), id);
    });
  });

  describe("manual entries", () => {
    test("adds, edits, and removes entries", () => {
      reset();
      const milk = createItem("Milk", null);
      const rice = createItem("Rice", null);
      const id = addManualItem(db, { itemTypeId: null, quantity: 2, notes: "vinegar" });
      let row = open()[0];
      assert.equal(row.name, "vinegar");
      assert.equal(row.itemTypeId, null);
      assert.equal(row.requestedQuantity, 2);

      updateManualItem(db, { id, itemTypeId: milk, quantity: 4, notes: "whole" });
      row = open()[0];
      assert.equal(row.name, "Milk");
      assert.equal(row.notes, "whole");
      assert.equal(row.requestedQuantity, 4);

      updateManualItem(db, { id, itemTypeId: rice, quantity: 1, notes: null });
      assert.equal(open()[0].name, "Rice");

      updateManualItem(db, { id, itemTypeId: null, quantity: 3, notes: "salt" });
      assert.deepEqual([open()[0].name, open()[0].itemTypeId, open()[0].requestedQuantity], ["salt", null, 3]);

      removeManualItem(db, id);
      assert.equal(open().length, 0);
      assert.equal(listRow(id), undefined);
    });

    test("validates input", () => {
      reset();
      const id = addManualItem(db, { itemTypeId: null, quantity: 1, notes: "tea" });
      assert.equal(errorOf(() => addManualItem(db, { itemTypeId: null, quantity: 1, notes: "  " })), "Choose an item or write a note.");
      assert.equal(errorOf(() => addManualItem(db, { itemTypeId: 999, quantity: 1, notes: null })), "Item not found.");
      assert.equal(errorOf(() => addManualItem(db, { itemTypeId: null, quantity: 0, notes: "x" })), "Quantity must be greater than zero.");
      assert.equal(errorOf(() => updateManualItem(db, { id, itemTypeId: null, quantity: 1, notes: null })), "Choose an item or write a note.");
      assert.equal(errorOf(() => updateManualItem(db, { id: 999, itemTypeId: null, quantity: 1, notes: "x" })), "Shopping list item not found.");
    });

    test("bought entries cannot be edited or removed, and suggestion state is not a manual entry", () => {
      reset();
      const id = addManualItem(db, { itemTypeId: null, quantity: 1, notes: "tea" });
      completeFreeFormItem(db, id);
      assert.equal(errorOf(() => updateManualItem(db, { id, itemTypeId: null, quantity: 1, notes: "x" })), "Shopping list item is no longer open.");
      assert.equal(errorOf(() => removeManualItem(db, id)), "Shopping list item is no longer open.");

      const milk = createItem("Milk", 3);
      hideSuggestion(db, milk);
      const hiddenRowId = (db.prepare("SELECT id FROM shopping_list_items WHERE status = 'hidden'").get() as { id: number }).id;
      assert.equal(errorOf(() => removeManualItem(db, hiddenRowId)), "Shopping list item not found.");
    });
  });

  describe("free-form completion and unmark", () => {
    test("completes a free-form entry without touching inventory", () => {
      reset();
      const id = addManualItem(db, { itemTypeId: null, quantity: 2, notes: "vinegar" });
      completeFreeFormItem(db, id);

      assert.equal(listRow(id)?.status, "purchased");
      assert.equal(open().length, 0);
      assert.equal(movementCount(), 0);
      assert.equal((db.prepare("SELECT COUNT(*) as count FROM inventory_batches").get() as { count: number }).count, 0);
      const bought = getShoppingList(db).bought;
      assert.deepEqual(
        bought.map((entry) => [entry.name, entry.quantity, entry.addedStock]),
        [["vinegar", 2, false]]
      );
      assert.equal(errorOf(() => completeFreeFormItem(db, id)), "Shopping list item is no longer open.");
    });

    test("saved-item entries cannot be completed without their stock details", () => {
      reset();
      const milk = createItem("Milk", null);
      const id = addManualItem(db, { itemTypeId: milk, quantity: 1, notes: null });
      assert.equal(errorOf(() => completeFreeFormItem(db, id)), "Saved items are marked as bought with their details.");
      assert.equal(listRow(id)?.status, "open");
    });

    test("unmarks a free-form entry", () => {
      reset();
      const id = addManualItem(db, { itemTypeId: null, quantity: 1, notes: "tea" });
      completeFreeFormItem(db, id);
      const result = unmarkPurchasedItem(db, id);

      assert.equal(result.stockKept, false);
      assert.equal(listRow(id)?.status, "open");
      assert.equal(open().length, 1);
      assert.equal(getShoppingList(db).bought.length, 0);
      assert.equal(errorOf(() => unmarkPurchasedItem(db, id)), "Shopping list item is not marked as bought.");
    });

    test("unmarking a confirmed saved item reopens it and keeps the stock it added", () => {
      reset();
      const milk = createItem("Milk", null);
      const id = addManualItem(db, { itemTypeId: milk, quantity: 2, notes: null });
      confirmShoppingItem(db, { listId: id, itemTypeId: milk, quantity: 2, userId: 1 });
      assert.equal(stock(milk), 2);
      assert.equal(getShoppingList(db).bought[0].addedStock, true);

      const result = unmarkPurchasedItem(db, id);
      assert.equal(result.stockKept, true);
      assert.equal(listRow(id)?.status, "open");
      assert.equal(stock(milk), 2);
      assert.equal(movementCount(), 1);
    });

    test("recently bought only covers the last days and a capped number of entries", () => {
      reset();
      const recent = addManualItem(db, { itemTypeId: null, quantity: 1, notes: "recent" });
      const old = addManualItem(db, { itemTypeId: null, quantity: 1, notes: "old" });
      completeFreeFormItem(db, recent);
      completeFreeFormItem(db, old);
      db.prepare("UPDATE shopping_list_items SET updated_at = datetime('now', ?) WHERE id = ?").run(`-${shopping.BOUGHT_WINDOW_DAYS + 1} days`, old);

      assert.deepEqual(
        getShoppingList(db).bought.map((entry) => entry.name),
        ["recent"]
      );

      for (let index = 0; index < shopping.BOUGHT_LIMIT + 5; index += 1) {
        completeFreeFormItem(db, addManualItem(db, { itemTypeId: null, quantity: 1, notes: `extra ${index}` }));
      }
      assert.equal(getShoppingList(db).bought.length, shopping.BOUGHT_LIMIT);
    });
  });

  describe("confirmation", () => {
    test("adds stock to the chosen brand with location, dates, and price", () => {
      reset();
      const milk = createItem("Milk", 6);
      const other = createVariant(db, { ...noFields, itemTypeId: milk, brand: "Other", commercialName: "Skim" }).id;
      const id = addManualItem(db, { itemTypeId: milk, quantity: 3, notes: null });

      const result = confirmShoppingItem(db, {
        listId: id,
        itemTypeId: milk,
        quantity: 3,
        productVariantId: other,
        locationId: 2,
        purchaseDate: "2026-10-01",
        expirationDate: "2026-10-20",
        unitPrice: 4.5,
        notes: "on sale",
        userId: 1
      });

      assert.equal(result.productVariantId, other);
      const batch = db
        .prepare(
          `SELECT product_variant_id as variantId, location_id as locationId, quantity, purchase_date as purchaseDate,
                  expiration_date as expirationDate, unit_price as unitPrice, notes FROM inventory_batches WHERE id = ?`
        )
        .get(result.batchId);
      assert.deepEqual(batch, {
        variantId: other,
        locationId: 2,
        quantity: 3,
        purchaseDate: "2026-10-01",
        expirationDate: "2026-10-20",
        unitPrice: 4.5,
        notes: "on sale"
      });
      const movement = db.prepare("SELECT movement_type as type, product_variant_id as variantId, user_id as userId FROM inventory_movements").get();
      assert.deepEqual(movement, { type: "shopping_confirmed", variantId: other, userId: 1 });
      assert.equal(listRow(id)?.status, "purchased");
      assert.equal(stock(milk), 3);
    });

    test("defaults to the preferred brand and the usual spot", () => {
      reset();
      const milk = createItem("Milk", 6);
      db.prepare("UPDATE item_types SET default_location_id = 2 WHERE id = ?").run(milk);
      const preferredId = (db.prepare("SELECT id FROM product_variants WHERE item_type_id = ? AND preferred = 1").get(milk) as { id: number }).id;
      const result = confirmShoppingItem(db, { listId: -milk, itemTypeId: milk, quantity: 6, expectedQuantity: 6, userId: 1 });

      assert.equal(result.productVariantId, preferredId);
      assert.equal(result.locationId, 2);
      assert.equal(stock(milk), 6);
    });

    test("rejects a foreign brand, a bad price, and a bad quantity without changing anything", () => {
      reset();
      const milk = createItem("Milk", 6);
      const rice = createItem("Rice", 6);
      const riceVariant = (db.prepare("SELECT id FROM product_variants WHERE item_type_id = ?").get(rice) as { id: number }).id;
      const id = addManualItem(db, { itemTypeId: milk, quantity: 1, notes: null });

      assert.equal(
        errorOf(() => confirmShoppingItem(db, { listId: id, itemTypeId: milk, quantity: 1, productVariantId: riceVariant, userId: 1 })),
        "Choose an active brand or version for this item."
      );
      assert.equal(errorOf(() => confirmShoppingItem(db, { listId: id, itemTypeId: milk, quantity: 1, unitPrice: -2, userId: 1 })), "Unit price must be zero or more.");
      assert.equal(errorOf(() => confirmShoppingItem(db, { listId: id, itemTypeId: milk, quantity: 0, userId: 1 })), "Purchase quantity must be greater than zero.");
      assert.equal(listRow(id)?.status, "open");
      assert.equal(movementCount(), 0);
    });

    test("a manual entry cannot be confirmed twice", () => {
      reset();
      const milk = createItem("Milk", null);
      const id = addManualItem(db, { itemTypeId: milk, quantity: 2, notes: null });
      confirmShoppingItem(db, { listId: id, itemTypeId: milk, quantity: 2, userId: 1 });

      assert.equal(errorOf(() => confirmShoppingItem(db, { listId: id, itemTypeId: milk, quantity: 2, userId: 1 })), "Shopping list item is no longer open.");
      assert.equal(stock(milk), 2);
      assert.equal(movementCount(), 1);
    });

    test("a suggestion cannot be confirmed twice and a partial purchase keeps the rest", () => {
      reset();
      const milk = createItem("Milk", 6);
      const confirmation = { listId: -milk, itemTypeId: milk, quantity: 2, expectedQuantity: 6, userId: 1 };
      confirmShoppingItem(db, confirmation);

      // The same stale form: the list now asks for 4, not 6.
      assert.equal(errorOf(() => confirmShoppingItem(db, confirmation)), "Shopping suggestion is no longer current.");
      assert.equal(stock(milk), 2);
      assert.equal(open()[0].requestedQuantity, 4);

      confirmShoppingItem(db, { ...confirmation, quantity: 4, expectedQuantity: 4 });
      assert.equal(open().length, 0);
      assert.equal(errorOf(() => confirmShoppingItem(db, { ...confirmation, quantity: 4, expectedQuantity: 4 })), "Shopping suggestion is no longer current.");
      assert.equal(stock(milk), 6);
      assert.equal(movementCount(), 2);
    });

    test("a suggestion for another item cannot be confirmed", () => {
      reset();
      const milk = createItem("Milk", 6);
      const rice = createItem("Rice", 6);
      assert.equal(errorOf(() => confirmShoppingItem(db, { listId: -milk, itemTypeId: rice, quantity: 1, userId: 1 })), "Shopping suggestion is no longer current.");
      assert.equal(stock(rice), 0);
    });
  });

  describe("category filter, grouping, and exports", () => {
    function seedList() {
      reset();
      createItem("Milk", 6, DAIRY);
      createItem("Rice", 4);
      createItem("Soap", 2, CLEANING);
      addManualItem(db, { itemTypeId: null, quantity: 1, notes: '=HYPERLINK("http://evil","x")' });
    }

    test("parses and rebuilds the view query", () => {
      assert.deepEqual(parseShoppingView({}), { category: null, grouped: false });
      assert.deepEqual(parseShoppingView({ category: "3", group: "category" }), { category: 3, grouped: true });
      assert.deepEqual(parseShoppingView({ category: "other" }), { category: "other", grouped: false });
      assert.deepEqual(parseShoppingView({ category: "x1", group: "nope" }), { category: null, grouped: false });
      assert.equal(shoppingViewQuery({ category: 3, grouped: true }), "category=3&group=category");
      assert.equal(shoppingViewQuery({ category: 3, grouped: true }, { category: null }), "group=category");
      assert.equal(shoppingViewQuery({ category: null, grouped: false }), "");
    });

    test("filters by top-level group, including subgroups, and by free-form entries", () => {
      seedList();
      const rows = open();
      const options = shoppingCategoryOptions(rows);
      assert.deepEqual(options.categories.map((category) => category.name), ["Food", "Cleaning"]);
      assert.equal(options.hasOther, true);

      assert.deepEqual(filterShoppingRows(rows, FOOD).map((row) => row.name).sort(), ["Milk", "Rice"]);
      assert.deepEqual(filterShoppingRows(rows, CLEANING).map((row) => row.name), ["Soap"]);
      assert.equal(filterShoppingRows(rows, "other").length, 1);
      assert.equal(filterShoppingRows(rows, null).length, 4);
    });

    test("groups by the item's own group in household order", () => {
      seedList();
      const groups = groupShoppingRows(open(), "Other");
      assert.deepEqual(
        groups.map((group) => [group.label, group.rows.map((row) => row.name)]),
        [
          ["Food", ["Rice"]],
          ["Dairy", ["Milk"]],
          ["Cleaning", ["Soap"]],
          ["Other", ['=HYPERLINK("http://evil","x")']]
        ]
      );
    });

    test("exports plain text, flat and grouped", () => {
      seedList();
      const rows = filterShoppingRows(open(), FOOD);
      const flat = shoppingListText(rows, { grouped: false }, { title: "Shopping list", otherLabel: "Other" });
      assert.ok(flat.startsWith("Shopping list\n\n"));
      assert.ok(flat.includes("[ ] 6 x Milk (Milk Brand Milk)"));
      assert.ok(flat.includes("[ ] 4 x Rice"));
      assert.ok(!flat.includes("Soap"));

      const grouped = shoppingListText(open(), { grouped: true }, { title: "Shopping list", otherLabel: "Other" });
      assert.ok(grouped.includes("\nDairy\n[ ] 6 x Milk"));
      assert.ok(grouped.includes("\nOther\n[ ] 1 x"));
    });

    test("exports CSV through toCsv with formulas neutralized", () => {
      seedList();
      const csv = toCsv(shoppingListCsvRows(open(), ["Item", "Group", "Amount", "In stock", "Keep", "Usually buy", "Notes"], (value) => value));
      const lines = csv.split("\r\n");

      assert.equal(lines[0], '"Item","Group","Amount","In stock","Keep","Usually buy","Notes"');
      assert.equal(lines.length, 5);
      assert.ok(lines.includes('"Milk","Dairy",6,0,6,"Milk Brand Milk",""'));
      const freeForm = lines.find((line) => line.includes("HYPERLINK"));
      assert.equal(freeForm, `"'=HYPERLINK(""http://evil"",""x"")","",1,"","","",""`);
      assert.ok(!lines.some((line) => line.startsWith('"=')));
    });
  });
}
