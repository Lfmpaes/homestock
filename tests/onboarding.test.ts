import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import Database from "better-sqlite3";
import { seedDefaults } from "../lib/db-startup.ts";
import { createItem, ItemMutationError, validatePurchaseDetails } from "../lib/items.ts";
import { runMigrations } from "../lib/migrations.ts";
import { applyOnboardingGroupsAndLocations, applyStarterItems, ONBOARDING_STARTER_ITEMS } from "../lib/onboarding.ts";

function fixture(t: TestContext) {
  const db = new Database(":memory:");
  t.after(() => db.close());
  runMigrations(db);
  seedDefaults(db);
  return db;
}

test("structure presets ignore unknown and repeated keys and restore archived parents", t => {
  const db = fixture(t);
  const apply = () => applyOnboardingGroupsAndLocations(db, {
    groupKeys: ["produce", "produce", "pets", "unknown"], locationKeys: ["freezer", "unknown"]
  });
  assert.deepEqual(apply(), { addedGroups: 2, addedLocations: 1 });
  assert.deepEqual(apply(), { addedGroups: 0, addedLocations: 0 });
  assert.deepEqual(db.prepare("SELECT name FROM categories WHERE parent_category_id IS NULL ORDER BY sort_order").pluck().all(),
    ["Food", "Cleaning", "Pets"]);
  db.exec(`UPDATE categories SET name = lower(name), is_archived = 1 WHERE name IN ('Food', 'Fresh Produce');
    UPDATE storage_locations SET name = 'FREEZER', is_archived = 1 WHERE name = 'Freezer'`);
  assert.deepEqual(apply(), { addedGroups: 1, addedLocations: 1 });
  assert.equal(db.prepare("SELECT count(*) FROM categories").pluck().get(), 10);
  assert.equal(db.prepare("SELECT count(*) FROM storage_locations").pluck().get(), 5);
  assert.equal(db.prepare("SELECT count(*) FROM categories WHERE is_archived").pluck().get(), 0);
  assert.equal(db.prepare("SELECT is_archived FROM storage_locations WHERE name = 'FREEZER'").pluck().get(), 0);
});

test("starter items are saved in the household language and still match either name", t => {
  const db = fixture(t);
  const translate = (name: string) => (name === "Milk" ? "Leite" : name);
  const apply = () => applyStarterItems(db, { itemKeys: ["milk"], userId: null, translate });
  assert.equal(apply().createdItemIds.length, 1);
  assert.deepEqual(db.prepare(`SELECT i.name, v.commercial_name FROM item_types i
    JOIN product_variants v ON v.item_type_id = i.id`).get(), { name: "Leite", commercial_name: "Leite" });
  assert.deepEqual(apply().skippedKeys, ["milk"]);
  assert.deepEqual(applyStarterItems(db, { itemKeys: ["milk"], userId: null }).createdItemIds.length, 1);
});

test("starter items use active fallbacks, rounded overrides and one opening movement per positive batch", t => {
  const db = fixture(t);
  db.exec("UPDATE categories SET is_archived = 1 WHERE name = 'Dairy'");
  const keys = ONBOARDING_STARTER_ITEMS.map(item => item.key);
  const apply = () => applyStarterItems(db, {
    itemKeys: [...keys, "milk", "unknown"], quantities: { milk: 2.6, eggs: -1, rice: NaN }, userId: null
  });
  assert.equal(apply().createdItemIds.length, 12);
  assert.equal(db.prepare("SELECT count(*) FROM inventory_batches").pluck().get(), 11);
  assert.equal(db.prepare("SELECT count(*) FROM inventory_movements WHERE movement_type = 'initial_stock'").pluck().get(), 11);
  assert.deepEqual(db.prepare(`SELECT c.name, b.quantity, m.quantity_delta FROM item_types i
    JOIN categories c ON i.category_id = c.id JOIN product_variants v ON v.item_type_id = i.id
    JOIN inventory_batches b ON b.product_variant_id = v.id JOIN inventory_movements m ON m.batch_id = b.id
    WHERE i.name = 'Milk'`).get(), { name: "Food", quantity: 3, quantity_delta: 3 });
  assert.equal(db.prepare(`SELECT l.name FROM storage_locations l JOIN item_types i ON i.default_location_id = l.id
    WHERE i.name = 'Dish Soap'`).pluck().get(), "Pantry");
  db.exec("UPDATE item_types SET name = 'MILK' WHERE name = 'Milk'");
  assert.deepEqual(apply(), { createdItemIds: [], skippedKeys: keys });
});

test("milk is skipped when only unrelated groups are available", t => {
  const db = fixture(t);
  db.exec("UPDATE categories SET is_archived = 1 WHERE name IN ('Food', 'Dairy')");
  assert.deepEqual(applyStarterItems(db, { itemKeys: ["milk"], userId: null }),
    { createdItemIds: [], skippedKeys: ["milk"] });
});

test("starter items skip missing categories and roll back together on failure", t => {
  const db = fixture(t);
  const input = { itemKeys: ["milk", "eggs"], userId: null };
  db.exec("UPDATE categories SET is_archived = 1");
  assert.deepEqual(applyStarterItems(db, input), { createdItemIds: [], skippedKeys: input.itemKeys });
  db.exec(`UPDATE categories SET is_archived = 0;
    CREATE TRIGGER stop BEFORE INSERT ON item_types WHEN NEW.name = 'Eggs' BEGIN SELECT RAISE(ABORT, 'stop'); END`);
  assert.throws(() => applyStarterItems(db, input), /stop/);
  assert.equal(db.prepare("SELECT count(*) FROM item_types").pluck().get(), 0);
});

test("initial stock records price, currency and dates and rejects invalid fields before writing", t => {
  const db = fixture(t);
  const input = {
    name: "Milk", unit: "unit", quantity: 2, targetQuantity: 4, minimumQuantity: 2, categoryId: 1,
    defaultLocationId: null, userId: null, commercialName: "Milk", notes: null, imagePath: null,
    brand: null, packageSize: null, packageUnit: null, purchaseDate: "2024-02-29", expirationDate: "2024-03-10",
    unitPrice: 3.5, currency: "EUR"
  };
  const reversed = { ...input, expirationDate: "2024-02-28" };
  assert.throws(() => validatePurchaseDetails(reversed), /cannot be before/);
  assert.throws(() => createItem(db, reversed), /cannot be before/);
  assert.throws(() => createItem(db, { ...input, unit: "invalid" }), /Choose a valid unit/);
  for (const bad of [{ purchaseDate: "2023-02-29" }, { expirationDate: "2024-13-01" }, { expirationDate: "3/2/24" },
    { unitPrice: -1 }, { unitPrice: Infinity }, { minimumQuantity: 5 }, { targetQuantity: NaN }, { minimumQuantity: -1 }, { name: " " }]) {
    assert.throws(() => createItem(db, { ...input, ...bad }), ItemMutationError);
  }
  assert.equal(db.prepare("SELECT count(*) FROM item_types").pluck().get(), 0);
  createItem(db, input);
  assert.deepEqual(db.prepare("SELECT purchase_date, expiration_date, unit_price, currency FROM inventory_batches").get(),
    { purchase_date: input.purchaseDate, expiration_date: input.expirationDate, unit_price: 3.5, currency: "EUR" });
});
