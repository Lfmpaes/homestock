{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { test } = require("node:test") as typeof import("node:test");
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const { runMigrations } = require("../lib/migrations.ts") as typeof import("../lib/migrations");
  const { getInventoryPage, getInventoryItems, queryInventory, inventorySummaries, parseInventoryView, inventoryQuery } =
    require("../lib/inventory-query.ts") as typeof import("../lib/inventory-query");

  const context = { today: "2026-04-01", alertDays: 7 };
  function fixture() {
    const db = new Database(":memory:");
    runMigrations(db);
    db.exec(`
      INSERT INTO categories (name, category_key, parent_category_id) VALUES
        ('Food','food',NULL), ('Dairy','food',1), ('Pets','custom',NULL);
      INSERT INTO storage_locations (name) VALUES ('Kitchen'), ('Cellar'), ('Garage');
      INSERT INTO item_types (name, category_id, default_location_id, target_quantity, minimum_quantity, image_path, notes, is_archived) VALUES
        ('Milk',2,1,9,1,' ','breakfast',0), ('apples',1,2,2,NULL,'fruit.jpg',NULL,0),
        ('Treats',3,NULL,8,NULL,NULL,NULL,0), ('Old',3,NULL,NULL,NULL,NULL,NULL,1),
        ('Yogurt',2,NULL,NULL,NULL,'y.jpg',NULL,0), ('Butter',2,NULL,5,1,'b.jpg',NULL,0);
      INSERT INTO product_variants (item_type_id, brand, commercial_name, variant_name, barcode, notes, is_archived) VALUES
        (1,'Farm','Classic','Skim','00987','50%_off',0), (1,NULL,'Whole',NULL,NULL,NULL,0),
        (1,NULL,'Hidden',NULL,NULL,NULL,1), (2,NULL,'Fruit',NULL,NULL,NULL,0),
        (5,NULL,'Plain',NULL,NULL,NULL,0), (6,NULL,'Salted',NULL,NULL,NULL,0);
      INSERT INTO inventory_batches (product_variant_id, quantity, location_id, expiration_date, notes) VALUES
        (1,1,2,'2026-04-03','special'), (1,1,2,'2026-04-03','special'),
        (2,1,1,NULL,NULL), (2,0,3,'2025-01-01','gone'), (3,99,3,NULL,NULL),
        (4,4,NULL,'2026-03-30',NULL), (5,5,NULL,'2026-06-01',NULL), (6,1,NULL,NULL,NULL);
      UPDATE item_types SET updated_at = '2026-01-01';
      UPDATE product_variants SET updated_at = '2026-01-01';
      UPDATE inventory_batches SET updated_at = '2026-01-01';
    `);
    const items = (view: import("../lib/inventory-query").InventoryView) => queryInventory(db, view, context);
    const ids = (view: import("../lib/inventory-query").InventoryView) => items(view).map(item => item.id);
    return { db, items, ids };
  }
  test("paginates filtered stock in sort order and loads summaries only for visible items", t => {
    const { db } = fixture();
    t.after(() => { db.close(); });
    db.exec(`
      WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<97)
      INSERT INTO item_types(name,category_id) SELECT printf('Page %03d',i),1 FROM n;
      INSERT INTO product_variants(item_type_id,commercial_name) SELECT id,name FROM item_types WHERE name LIKE 'Page %';
      INSERT INTO inventory_batches(product_variant_id,quantity) SELECT id,id FROM product_variants WHERE commercial_name LIKE 'Page %';
    `);
    const view = parseInventoryView({ q: "Page", category: "1", sort: "lowest_stock", page: "2" });
    assert.deepEqual(parseInventoryView(Object.fromEntries(new URLSearchParams(inventoryQuery(view)))), view);
    const all = queryInventory(db, view, context);
    for (const [requested, expected] of [[-1, 1], [2, 2], [999, 3]]) {
      const result = getInventoryPage(db, { ...view, page: requested }, context);
      assert.equal(result.totalPages, 3);
      assert.equal(result.page, expected);
      assert.deepEqual(result.items, all.slice((expected - 1) * 48, expected * 48));
      assert.deepEqual(new Set(result.summaries.keys()), new Set(result.items.map(item => item.id)));
    }
    const empty = getInventoryPage(db, { q: "absent", page: 3 }, context);
    assert.equal(empty.totalPages, 1);
    assert.equal(empty.page, 1);
    assert.equal(empty.items.length, 0);
    assert.equal(inventoryQuery(parseInventoryView({ page: "1.5" })), "");
  });

  test("search keeps one complete stock total across all matching fields", () => {
    const { db, items, ids } = fixture();
    for (const q of ["ilk", "FARM", "lassic", "skim", "098", "Kitchen", "breakfast", "%_", "special"]) {
      assert.deepEqual(items({ q }).map(item => [item.id, item.currentQuantity]), [[1, 3]], q);
    }
    assert.deepEqual(ids({ q: "cellar" }), [2, 1]);
    for (const q of ["garage", "gone", "hidden"]) assert.deepEqual(ids({ q }), []);
    db.close();
  });

  test("parent, exact child, default or stocked location, status, expiration, photo and archive filters combine", () => {
    const { db, ids } = fixture();
    for (const category of [1, "food"] as const) assert.deepEqual(ids({ category }), [2, 6, 1, 5]);
    assert.deepEqual(ids({ category: 3 }), [3]);
    assert.deepEqual(ids({ subcategory: 2 }), [6, 1, 5]);
    assert.deepEqual(ids({ location: 2 }), [2, 1]);
    assert.deepEqual(ids({ location: 3 }), []);
    assert.deepEqual(ids({ status: "adequate" }), [2]);
    assert.deepEqual(ids({ status: "low" }), [6]);
    assert.deepEqual(ids({ status: "out_of_stock" }), [3]);
    assert.deepEqual(ids({ status: "not_configured" }), [5]);
    assert.deepEqual(ids({ expiring: "expired" }), [2]);
    assert.deepEqual(ids({ expiring: "soon" }), [1]);
    assert.deepEqual(ids({ expiring: "any" }), [2, 1]);
    assert.deepEqual(ids({ missingImage: true }), [1, 3]);
    assert.deepEqual(ids({ archived: true }), [4]);
    assert.deepEqual(ids({ category: 1, subcategory: 2, q: "whole", location: 2, status: "below_target",
      missingImage: true, expiring: "soon" }), [1]);
    db.close();
  });

  test("sorts by name, stock, gap, dates with undated last, or latest edit including depleted stock", () => {
    const { db, ids } = fixture();
    db.exec(`
      UPDATE item_types SET updated_at = '2026-02-01' WHERE id = 3;
      UPDATE product_variants SET updated_at = '2026-03-01' WHERE id = 6;
      UPDATE inventory_batches SET updated_at = '2026-04-01' WHERE quantity = 0;
    `);
    assert.deepEqual(ids({ sort: "name" }), [2, 6, 1, 3, 5]);
    assert.deepEqual(ids({ sort: "lowest_stock" }), [3, 6, 1, 2, 5]);
    assert.deepEqual(ids({ sort: "largest_gap" }), [3, 1, 6, 2, 5]);
    assert.deepEqual(ids({ sort: "nearest_expiration" }), [2, 1, 5, 6, 3]);
    assert.deepEqual(getInventoryItems(db).map(item => item.id), [3, 6, 1, 5, 2]);
    assert.deepEqual(ids({}), [2, 6, 1, 3, 5]);
    assert.deepEqual(ids({ sort: "updated" }), [1, 6, 3, 2, 5]);
    db.close();
  });

  test("bulk summary combines identical dates and places, excluding archived brands and empty locations", () => {
    const { db } = fixture();
    const result = inventorySummaries(db, [1, 2], context);
    assert.deepEqual([...result.keys()], [1, 2]);
    assert.deepEqual(result.get(1), [
      { label: "Farm Classic Skim", quantity: 2, location: "Cellar", expiration: "2026-04-03", state: "expiring_soon" },
      { label: "Whole", quantity: 1, location: "Kitchen", expiration: null, state: "none" }
    ]);
    assert.equal(result.get(2)?.[0].state, "expired");
    db.close();
  });

  test("group names, literal search characters and location filters preserve totals", () => {
    const { db, ids, items } = fixture();
    db.exec(`
      INSERT INTO categories (name, category_key) VALUES ('Cleaning', 'cleaning');
      UPDATE item_types SET category_id = 4, notes = 'dog''s' WHERE id = 3;
    `);
    assert.deepEqual(ids({ q: "Food" }), [2, 6, 1, 5]);
    assert.deepEqual(ids({ q: "Dairy" }), [6, 1, 5]);
    assert.deepEqual(ids({ category: 2 }), [6, 1, 5]);
    assert.deepEqual(ids({ category: "cleaning" }), [3]);
    assert.deepEqual(ids({ status: "below_target" }), [1]);
    for (const q of ["%", "_"]) assert.deepEqual(ids({ q }), [1]);
    assert.deepEqual(ids({ q: "'" }), [3]);
    const milk = items({ location: 2 }).find(item => item.id === 1);
    assert.equal(milk?.currentQuantity, 3);
    assert.equal(milk?.variantsCount, 2);
    db.close();
  });

  test("invalid dates sort with undated items and empty brands are omitted", () => {
    const { db, ids } = fixture();
    db.exec(`
      UPDATE inventory_batches SET expiration_date = '2025-02-30' WHERE product_variant_id = 6;
      UPDATE inventory_batches SET quantity = 0 WHERE product_variant_id = 2;
      INSERT INTO product_variants (item_type_id, commercial_name) VALUES (1, 'Never bought');
    `);
    assert.deepEqual(ids({ sort: "nearest_expiration" }), [2, 1, 5, 6, 3]);
    assert.deepEqual(inventorySummaries(db, [1], context).get(1)?.map(row => row.label), ["Farm Classic Skim"]);
    db.close();
  });

  test("URL round trip canonicalizes valid values and drops malformed and repeated parameters", () => {
    const query = "q=tea+%26+milk&category=food&subcategory=2&location=3&status=low&expiring=soon&missingImage=1&archived=1&sort=updated";
    const parse = (s: string) => parseInventoryView(Object.fromEntries(new URLSearchParams(s)));
    assert.equal(parse("").sort, "name");
    assert.equal(inventoryQuery(parse("sort=name")), "");
    assert.equal(inventoryQuery(parse(query)), query);
    assert.equal(inventoryQuery(parse("category=2&expiring=1")), "category=2&expiring=soon");
    assert.equal(inventoryQuery(parseInventoryView({ q: ["a","b"], category: "-5", subcategory: "1.2", location: "9e9",
      status: "fake", expiring: "no", archived: "true", sort: "abc", foo: "bar" })), "");
  });
}
