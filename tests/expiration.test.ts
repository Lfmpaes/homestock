{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { test } = require("node:test") as typeof import("node:test");
  const { execFileSync } = require("node:child_process") as typeof import("node:child_process");
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const { runMigrations } = require("../lib/migrations.ts") as typeof import("../lib/migrations");
  const { adjustItemStock } = require("../lib/inventory.ts") as typeof import("../lib/inventory");
  const { daysUntil, expirationStateFor, findUseFirstBatchId, getExpirationContext, getExpiringItems, getItemExpirations, localToday } =
    require("../lib/expiration.ts") as typeof import("../lib/expiration");

  const context = { today: "2026-03-01", alertDays: 7 };

  test("the expiration date and last alert day are inclusive", () => {
    assert.equal(getExpirationContext().alertDays, 7);
    assert.equal(expirationStateFor("2026-02-28", context), "expired");
    assert.equal(expirationStateFor("2026-03-01", context), "expiring_soon");
    assert.equal(expirationStateFor("2026-03-08", context), "expiring_soon");
    assert.equal(expirationStateFor("2026-03-09", context), "fresh");
    assert.equal(expirationStateFor("2026-03-08", { ...context, alertDays: 6 }), "fresh");
    for (const date of [null, "", "2026-02-30", "2026-2-01", "2026-13-01", "2026-03-01T00:00:00Z"]) {
      assert.equal(daysUntil(date, context.today), null);
      assert.equal(expirationStateFor(date, context), "none");
    }
  });

  test("calendar differences include leap days and ignore daylight saving hours", () => {
    assert.equal(daysUntil("2024-02-29", "2024-02-28"), 1);
    assert.equal(daysUntil("2024-03-01", "2024-02-28"), 2);
    assert.equal(daysUntil("2025-02-29", "2025-02-28"), null);
    const before = localToday(new Date("2026-03-08T05:00:00Z"), "America/New_York");
    const after = localToday(new Date("2026-03-10T03:30:00Z"), "America/New_York");
    assert.equal(before, "2026-03-08");
    assert.equal(after, "2026-03-09");
    assert.equal(daysUntil(after, before), 1);
  });

  test("today uses the explicit timezone or the process timezone around midnight", () => {
    const instant = new Date("2026-03-01T01:00:00Z");
    assert.equal(localToday(instant, "UTC"), "2026-03-01");
    assert.equal(localToday(instant, "America/Sao_Paulo"), "2026-02-28");
    const today = execFileSync(process.execPath, [
      "--experimental-strip-types", "-e",
      'process.stdout.write(require("./lib/expiration.ts").getExpirationContext(new Date("2026-03-01T01:00:00Z")).today)'
    ], { env: { ...process.env, TZ: "America/Sao_Paulo" }, encoding: "utf8" });
    assert.equal(today, "2026-02-28");
  });

  test("only active stock contributes to alerts, with one entry per item ordered by date and name", () => {
    const db = new Database(":memory:");
    runMigrations(db);
    db.exec(`
      INSERT INTO categories (name, category_key) VALUES ('Food', 'food');
      INSERT INTO item_types (name, category_id, is_archived) VALUES
        ('Milk',1,0), ('Butter',1,0), ('Apples',1,0), ('Yogurt',1,0), ('Archived',1,1), ('Rice',1,0), ('Tea',1,0);
      INSERT INTO product_variants (id, item_type_id, commercial_name) SELECT id, id, name FROM item_types;
      INSERT INTO product_variants (id, item_type_id, commercial_name, is_archived) VALUES (8,1,'Old',1), (9,1,'Other',0);
      INSERT INTO inventory_batches (product_variant_id, quantity, expiration_date) VALUES
        (1,2,'2026-03-08'), (1,0.1,'2026-02-28'), (9,0.2,'2026-02-27'), (1,1,'2026-03-10'),
        (1,0,'2025-01-01'), (8,50,'2025-01-01'), (5,10,'2025-01-01'),
        (2,1,'2026-03-02'), (3,1,'2026-03-02'), (4,1,'2026-03-01'),
        (6,1,'2026-03-09'), (7,1,NULL), (7,1,'2026-02-30');
    `);
    const items = getItemExpirations(db, context);
    const mixed = {
      state: "expired", nearestExpiration: "2026-02-27", daysUntilExpiration: -2,
      expiredQuantity: 0.3, expiringSoonQuantity: 2
    };
    assert.deepEqual(items.get(1), mixed);
    assert.deepEqual([...getItemExpirations(db, context, 1)], [[1, mixed]]);
    assert.equal(items.get(6)?.state, "fresh");
    assert.equal(items.has(5), false);
    assert.equal(items.has(7), false);
    const { expired, expiringSoon } = getExpiringItems(db, context);
    assert.deepEqual(expired, [{ ...mixed, itemTypeId: 1, name: "Milk", unit: "unit", categoryKey: "food", imagePath: null }]);
    assert.deepEqual(expiringSoon.map((item) => item.name), ["Yogurt", "Apples", "Butter"]);

    const result = adjustItemStock(db, { itemTypeId: 1, delta: -1, reason: "Used", userId: null });
    assert.equal(result.before, 3.3);
    assert.equal(result.after, 2.3);
    assert.equal(result.allocations[0].batchId, 3);
    db.close();
  });

  test("use first needs a choice and skips expired, invalid, empty and archived batches", () => {
    const batch = (id: number, expirationDate: string | null) => ({ id, expirationDate, quantity: 1, variantArchived: false });
    const today = batch(5, context.today);
    const undated = batch(1, null);
    const expired = batch(2, "2026-02-28");
    assert.equal(findUseFirstBatchId([today], context), null);
    assert.equal(findUseFirstBatchId([undated, batch(3, null)], context), null);
    assert.equal(findUseFirstBatchId([expired, batch(3, "2026-02-30")], context), null);
    assert.equal(findUseFirstBatchId([today, { ...undated, quantity: 0 }, { ...expired, variantArchived: true }], context), null);
    assert.equal(findUseFirstBatchId([expired, today], context), 5);
    assert.equal(findUseFirstBatchId([undated, batch(3, "2026-04-01")], context), 3);
    assert.equal(findUseFirstBatchId([expired, batch(3, "2026-03-02"), today, batch(4, context.today)], context), 4);
  });
}
