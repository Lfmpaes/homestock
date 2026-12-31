import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { createBackup, restoreBackup } from "../lib/backup.ts";
import { getItemBatches, setBatchQuantity, updateBatchDetails } from "../lib/batches.ts";
import { createTranslator } from "../lib/i18n.ts";
import { updateItemType } from "../lib/items.ts";
import { LATEST_SCHEMA_VERSION, migrations, runMigrations } from "../lib/migrations.ts";
import { getNotifications } from "../lib/notifications.ts";
import { getPreferences, householdExpirationContext, PreferenceError, setOnboardingCompleted, updatePreferences } from "../lib/preferences.ts";

const now = new Date("2026-03-01T01:00:00Z");
const prefs = { currency: "EUR", timeZone: "America/Sao_Paulo", expirationAlertDays: 1, requireCorrectionReason: false };

function fixture(t: TestContext) {
  const db = new Database(":memory:");
  t.after(() => db.close());
  runMigrations(db);
  db.exec(`
    INSERT INTO categories (name) VALUES ('Food');
    INSERT INTO item_types (name,category_id,minimum_quantity,is_archived,notifications_enabled) VALUES
      ('Milk',1,2,0,1), ('Bread',1,NULL,0,1), ('Tea',1,NULL,0,1), ('Rice',1,2,1,1),
      ('Coffee',1,2,0,0), ('Salt',1,NULL,0,1), ('Beans',1,NULL,0,1);
    INSERT INTO product_variants (id,item_type_id,commercial_name) SELECT id,id,name FROM item_types;
    INSERT INTO inventory_batches (product_variant_id,quantity,expiration_date) VALUES
      (1,2,'2026-03-01'), (2,1,'2026-02-26'), (4,1,'2025-01-01'), (5,1,'2025-01-01'),
      (6,3,'2026-03-02'), (7,1,'2026-02-27');
  `);
  return db;
}

test("preferences default, persist, reject invalid replacements and reset", t => {
  const db = fixture(t);
  const defaults = getPreferences(db);
  assert.deepEqual(defaults, { currency: null, timeZone: null, expirationAlertDays: 7, requireCorrectionReason: true, onboardingCompleted: false });
  for (const expirationAlertDays of [0, 365, 1]) {
    updatePreferences(db, { ...prefs, expirationAlertDays });
    assert.deepEqual(getPreferences(db), { ...prefs, expirationAlertDays, onboardingCompleted: false });
  }
  for (const invalid of [{ currency: "usd" }, { currency: "XYZ" }, { timeZone: "Invalid/Zone" }, { timeZone: "+02:00" },
    ...[-1, 366, 1.1, NaN].map(expirationAlertDays => ({ expirationAlertDays }))]) {
    assert.throws(() => updatePreferences(db, { ...prefs, ...invalid }), PreferenceError);
  }
  assert.deepEqual(getPreferences(db), { ...prefs, onboardingCompleted: false });
  assert.deepEqual(householdExpirationContext(db, now), { today: "2026-02-28", alertDays: 1 });
  updatePreferences(db, defaults);
  assert.deepEqual(getPreferences(db), defaults);
});

test("onboarding can be set separately and survives ordinary preference updates", t => {
  const db = fixture(t);
  setOnboardingCompleted(db, true);
  updatePreferences(db, prefs);
  assert.deepEqual(getPreferences(db), { ...prefs, onboardingCompleted: true });
  setOnboardingCompleted(db, false);
  assert.deepEqual(getPreferences(db), { ...prefs, onboardingCompleted: false });
  updatePreferences(db, { ...prefs, onboardingCompleted: true });
  assert.equal(getPreferences(db).onboardingCompleted, true);
});

test("currency overrides, civil dates and UTC SQLite timestamps in both languages", () => {
  for (const locale of ["en", "pt-BR"] as const) {
    const tr = createTranslator(locale, prefs);
    const format = (currency: string) => new Intl.NumberFormat(locale, { style: "currency", currency }).format(42);
    assert.equal(createTranslator(locale).money(42), format(locale === "en" ? "USD" : "BRL"));
    assert.equal(tr.money(42), format("EUR"));
    assert.equal(tr.money(42, "JPY"), format("JPY"));
    assert.equal(tr.date("2026-03-01"), locale === "en" ? "3/1/2026" : "01/03/2026");
    assert.equal(tr.dateTime("2026-03-01T01:00:00Z"), tr.dateTime(now));
    assert.equal(tr.dateTime("2026-03-01T01:00:00.000Z"), tr.dateTime(now));
    assert.equal(tr.dateTime("2026-03-01 01:00:00"), new Intl.DateTimeFormat(locale, {
      timeZone: prefs.timeZone, dateStyle: "short", timeStyle: "short"
    }).format(now));
  }
});

test("corrections enforce the configured reason and prices retain their original currency", t => {
  const db = fixture(t);
  const correction = { batchId: 1, reason: " ", userId: null, quantity: 4 };
  assert.throws(() => setBatchQuantity(db, correction), /reason/);
  setBatchQuantity(db, { ...correction, requireReason: false });
  assert.deepEqual(db.prepare("SELECT reason,quantity_delta FROM inventory_movements").get(), { reason: null, quantity_delta: 2 });
  const edit = { batchId: 1, userId: null, purchaseDate: null, expirationDate: null, notes: null };
  updateBatchDetails(db, { ...edit, unitPrice: 2, currency: "BRL" });
  updateBatchDetails(db, { ...edit, unitPrice: 3, currency: "USD" });
  assert.equal(getItemBatches(db, 1).batches[0].currency, "BRL");
});

test("alerts sort by exception and date, include overlapping needs and exclude muted or archived items", t => {
  const db = fixture(t);
  updatePreferences(db, prefs);
  const alerts = () => getNotifications(db, now).map(a => [a.kind, a.name, a.quantity]);
  assert.deepEqual(alerts(), [
    ["expired", "Bread", 1], ["expired", "Beans", 1], ["expiring_soon", "Milk", 2],
    ["out_of_stock", "Tea", 0], ["low", "Milk", 2]
  ]);
  const item = { itemTypeId: 1, categoryId: 1, name: "Milk", unit: "unit", minimumQuantity: 2,
    targetQuantity: null, notes: null, defaultLocationId: null, userId: null };
  updateItemType(db, { ...item, notificationsEnabled: false });
  updateItemType(db, item);
  assert.equal(alerts().length, 3);
  const events = db.prepare("SELECT details FROM inventory_events").pluck().all() as string[];
  assert.equal(events.length, 1);
  assert.ok(JSON.parse(events[0]).changes.some((c: { field: string }) => c.field === "notificationsEnabled"));
  updateItemType(db, { ...item, notificationsEnabled: true });
  updatePreferences(db, { ...prefs, expirationAlertDays: 0 });
  assert.equal(alerts().length, 4);
});

test("expired and still usable purchases have distinct dates and amounts", t => {
  const db = fixture(t);
  updatePreferences(db, prefs);
  db.exec("INSERT INTO inventory_batches(product_variant_id,quantity,expiration_date) VALUES(2,3,'2026-02-28')");
  assert.deepEqual(getNotifications(db, now).filter(a => a.itemTypeId === 2).map(a => [a.kind, a.expirationDate, a.quantity]), [
    ["expired", "2026-02-26", 1], ["expiring_soon", "2026-02-28", 3]
  ]);
});

test("restoring a v5 backup replaces preferences and enables existing items", async t => {
  const root = mkdtempSync(join(tmpdir(), "wp10-"));
  const old = new Database(join(root, "old.db"));
  const live = new Database(join(root, "live.db"));
  t.after(() => {
    old.close();
    live.close();
    rmSync(root, { recursive: true, force: true });
  });
  runMigrations(old, migrations.slice(0, 5));
  runMigrations(live);
  updatePreferences(live, prefs);
  old.exec(`INSERT INTO users(username,display_name,password_hash) VALUES('owner','Owner','scrypt:${"a".repeat(32)}:${"b".repeat(128)}');
    INSERT INTO categories(name) VALUES('Food');
    INSERT INTO item_types(category_id,name) VALUES(1,'Rice')`);
  const uploads = join(root, "uploads");
  restoreBackup(live, uploads, await createBackup(old, uploads));
  assert.equal(live.pragma("user_version", { simple: true }), LATEST_SCHEMA_VERSION);
  assert.equal(getPreferences(live).onboardingCompleted, true);
  assert.equal(getPreferences(live).currency, null);
  assert.equal(getNotifications(live)[0].name, "Rice");
});
