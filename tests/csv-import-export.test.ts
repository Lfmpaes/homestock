import { readFileSync, readdirSync } from "node:fs";
import { createTranslator } from "../lib/i18n.ts";
import { getInventoryItems } from "../lib/inventory-query.ts";
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import Database from "better-sqlite3";
import { importItemsCsv, parseCsv, maxCsvBytes } from "../lib/csv-import.ts";
import { inventoryCsv, exportDataCsv, importTemplateCsv, itemColumns } from "../lib/data-export.ts";
import { runMigrations } from "../lib/migrations.ts";
import { seedDefaults } from "../lib/db-startup.ts";

function fixture(t: TestContext) {
  const db = new Database(":memory:");
  t.after(() => { db.close(); });
  runMigrations(db);
  seedDefaults(db);
  db.exec("INSERT INTO users(username,display_name,password_hash) VALUES('tester','@owner','test')");
  return db;
}

test("BOM, doubled quotes, quoted commas, CRLF, embedded newlines and trailing empties", () => {
  assert.deepEqual(parseCsv('\uFEFFname,notes,brand\r\n"Rice, brown","say ""yes""\nplease",\r\n'), [
    ["name", "notes", "brand"], ["Rice, brown", 'say "yes"\nplease', ""]
  ]);
  for (const invalid of ['"unclosed', 'a"b', '"ok"bad', "a\rb"]) assert.throws(() => parseCsv(invalid));
});

test("template imports a preferred product, batch and attributed starting movement", t => {
  const db = fixture(t);
  const csv = importTemplateCsv();
  assert.deepEqual(parseCsv(csv)[0], itemColumns);
  assert.deepEqual(importItemsCsv(db, 1, csv), { imported: 1, errors: [] });
  assert.deepEqual(db.prepare("SELECT name,notes FROM item_types").get(), { name: "Rice", notes: "For soups, salads and sides" });
  assert.deepEqual(db.prepare("SELECT brand,preferred,variant_name FROM product_variants").get(),
    { brand: "Harvest", preferred: 1, variant_name: "Brown" });
  assert.deepEqual(db.prepare("SELECT quantity,unit_price,currency,expiration_date FROM inventory_batches").get(),
    { quantity: 2, unit_price: 3.5, currency: "USD", expiration_date: "2030-06-30" });
  assert.deepEqual(db.prepare("SELECT movement_type,user_id,quantity_before,quantity_after,quantity_delta,reason FROM inventory_movements").get(),
    { movement_type: "initial_stock", user_id: 1, quantity_before: 0, quantity_after: 2, quantity_delta: 2, reason: "CSV import" });
});

test("resolves translated defaults and reuses custom categories and locations within a file", t => {
  const db = fixture(t);
  const csv = '\uFEFFname,category,subcategory,location,notes\nTea,ALIMENTOS,Bebidas,despensa,"Tea,\nblack"\nTowels,Home,Linens,Hall,\nSheets,home,LINENS,hall,';
  assert.equal(importItemsCsv(db, 1, csv).imported, 3);
  assert.deepEqual(db.prepare(`SELECT c.name, l.name AS spot, i.notes FROM item_types i
    JOIN categories c ON c.id=i.category_id JOIN storage_locations l ON l.id=i.default_location_id ORDER BY i.id`).all(),
    [{ name: "Beverages", spot: "Pantry", notes: "Tea,\nblack" }, ...Array(2).fill({ name: "Linens", spot: "Hall", notes: null })]);
  assert.equal(db.prepare("SELECT count(*) FROM categories").pluck().get(), 10);
  assert.equal(db.prepare("SELECT count(*) FROM storage_locations").pluck().get(), 5);
  assert.equal(db.prepare("SELECT count(*) FROM inventory_movements").pluck().get(), 0);
});

test("reports every invalid field and rolls back on database failure", t => {
  const db = fixture(t);
  const input = "name,unit,current_quantity,target_quantity,minimum_quantity,unit_price,expiration_date\nGood,kg,1,1,2,,\n,bad,-1,NaN,Infinity,-4,2025-02-29\nMilk,unit,,,,,bad";
  const { errors } = importItemsCsv(db, 1, input);
  assert.deepEqual(errors.filter(e => e.row === 3).map(e => e.field).sort(),
    ["current_quantity", "expiration_date", "minimum_quantity", "name", "target_quantity", "unit", "unit_price"]);
  assert.equal(errors.find(e => e.row === 4)?.field, "expiration_date");
  for (const bad of ["", "name,name\na,b", "name\na,b", "name\n" + "a\n".repeat(1001), "name\n" + "a".repeat(maxCsvBytes)]) {
    assert.ok(importItemsCsv(db, 1, bad).errors.length);
  }
  assert.throws(() => importItemsCsv(db, 999, "name,category,current_quantity\nA,New,0\nB,New,1"));
  assert.equal(db.prepare("SELECT count(*) FROM item_types").pluck().get(), 0);
  assert.equal(db.prepare("SELECT count(*) FROM categories").pluck().get(), 8);
});

test("all exports protect text cells and preserve numeric audit fields and event details", t => {
  const db = fixture(t);
  importItemsCsv(db, 1, "name,brand,current_quantity\n=SUM(A1),+Brand,3");
  db.exec(`INSERT INTO inventory_movements(product_variant_id,batch_id,movement_type,quantity_delta,quantity_before,
    quantity_after,reason,user_id,operation_id,reverses_movement_id) VALUES(1,1,'reversal',-3,3,0,'-reason',1,'op',1);
    INSERT INTO inventory_events(item_type_id,event_type,user_id,details) VALUES(1,'changed',1,'{"a":2}')`);
  for (const kind of ["variants", "batches", "movements", "events"] as const) {
    const csv = exportDataCsv(db, kind);
    const [header, ...rows] = parseCsv(csv);
    assert.equal(rows[0][header.indexOf("item")], "'=SUM(A1)");
    if (kind !== "events") assert.equal(rows[0][header.indexOf("brand")], "'+Brand");
    if (kind === "movements") {
      assert.match(csv, /,-3,3,0,"'-reason",1,"'@owner","op",1$/);
      assert.deepEqual(header.slice(-4), ["user_id", "user", "operation_id", "reverses_movement_id"]);
    }
    if (kind === "events") assert.equal(rows[0][header.indexOf("details")], '{"a":2}');
  }
});

test("rejects excess quantity precision while preserving price precision", t => {
  const db = fixture(t);
  for (const field of ["current_quantity", "target_quantity", "minimum_quantity"]) {
    assert.deepEqual(importItemsCsv(db, 1, `name,${field}\nMilk,1.0001`).errors, [{ row: 2, field, message: "precision" }]);
  }
  assert.equal(importItemsCsv(db, 1, "name,current_quantity,unit_price\nMilk,1.001,1.0001").imported, 1);
  assert.deepEqual(db.prepare("SELECT quantity,unit_price FROM inventory_batches").all(), [{ quantity: 1.001, unit_price: 1.0001 }]);
});

test("inventory export translates headers and status, protects text and keeps quantities numeric", t => {
  const db = fixture(t);
  db.exec(`
    INSERT INTO item_types(name,category_id,control_unit,target_quantity,minimum_quantity) VALUES ('=Coffee',1,'kg',4,1);
    INSERT INTO product_variants(item_type_id,commercial_name) VALUES (1,'Roast');
    INSERT INTO inventory_batches(product_variant_id,quantity) VALUES (1,2.5);
  `);
  const items = getInventoryItems(db);
  for (const locale of ["en", "pt-BR"] as const) {
    const translator = createTranslator(locale);
    const csv = inventoryCsv(items, translator);
    const [header, row] = parseCsv(csv);
    assert.deepEqual(header, translator.t.csv.header);
    assert.equal(header[2], locale === "en" ? "Current stock" : "Estoque atual");
    assert.equal(row[0], "'=Coffee");
    assert.equal(row[6], translator.t.status.below_target);
    assert.match(csv, /,2\.5,4,1,/);
  }
});

test("every export GET authenticates before exporting and prevents caching", () => {
  const root = "app/api/export";
  const routes = readdirSync(root, { recursive: true, encoding: "utf8" }).filter(file => file.endsWith("route.ts"));
  assert.ok(routes.length > 0);
  const helpers = readFileSync("lib/data-export.ts", "utf8");
  for (const file of routes) {
    const source = readFileSync(`${root}/${file}`, "utf8");
    assert.match(source, /export async function GET\([^)]*\)\s*\{\s*await requireUser\(\)/, file);
    assert.match(source, /"Cache-Control": "no-store"/, file);
    const helper = source.match(/\b(toCsv|inventoryCsv|exportDataCsv|importTemplateCsv)\(/)?.[1];
    assert.ok(helper, file);
    if (helper !== "toCsv") {
      const body = helpers.split(`export function ${helper}(`)[1].split("\n}")[0];
      assert.match(body, /return toCsv\(/, file);
    }
  }
});
