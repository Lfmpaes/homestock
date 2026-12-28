import type Database from "better-sqlite3";

// Startup steps that several processes may run at once on the same new database file (`next build` loads
// lib/db.ts in parallel workers). This module must not import lib/db.ts so tests can run it on any Database.

const WAL_RETRY_MS = 5000;
const WAL_RETRY_STEP_MS = 25;

type CountRow = { count: number };
type IdRow = { id: number };

// SQLite reports "database is locked" immediately, ignoring the busy timeout, when another process is
// switching the same file to WAL. The switch is persistent, so waiting briefly and asking again is enough.
export function enableWalMode(database: Database.Database) {
  const deadline = Date.now() + WAL_RETRY_MS;
  for (;;) {
    try {
      database.pragma("journal_mode = WAL");
      return;
    } catch (error) {
      const busy = (error as { code?: string }).code?.startsWith("SQLITE_BUSY");
      if (!busy || Date.now() >= deadline) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, WAL_RETRY_STEP_MS);
    }
  }
}

function hasCategories(database: Database.Database) {
  return (database.prepare("SELECT COUNT(*) as count FROM categories").get() as CountRow).count > 0;
}

// Checks again inside an immediate transaction, so parallel processes cannot both insert the defaults.
export function seedDefaults(database: Database.Database) {
  if (hasCategories(database)) return;
  database
    .transaction(() => {
      if (!hasCategories(database)) insertDefaults(database);
    })
    .immediate();
}

function insertDefaults(database: Database.Database) {
  const insertCategory = database.prepare(
    "INSERT INTO categories (name, category_key, icon, is_default, sort_order) VALUES (?, ?, ?, 1, ?)"
  );
  insertCategory.run("Food", "food", "kitchen", 1);
  insertCategory.run("Cleaning", "cleaning", "cleaning_services", 2);

  const insertSubcategory = database.prepare(
    "INSERT INTO categories (name, category_key, parent_category_id, icon, is_default, sort_order) VALUES (?, ?, ?, ?, 1, ?)"
  );
  const food = database.prepare("SELECT id FROM categories WHERE category_key = 'food'").get() as IdRow;
  const cleaning = database.prepare("SELECT id FROM categories WHERE category_key = 'cleaning'").get() as IdRow;

  insertSubcategory.run("Beverages", "food", food.id, "local_drink", 1);
  insertSubcategory.run("Dairy", "food", food.id, "grocery", 2);
  insertSubcategory.run("Pantry Staples", "food", food.id, "shelves", 3);
  insertSubcategory.run("Laundry", "cleaning", cleaning.id, "local_laundry_service", 1);
  insertSubcategory.run("Kitchen Cleaning", "cleaning", cleaning.id, "countertops", 2);
  insertSubcategory.run("Bathroom Cleaning", "cleaning", cleaning.id, "bathroom", 3);

  const insertLocation = database.prepare("INSERT INTO storage_locations (name, description) VALUES (?, ?)");
  insertLocation.run("Pantry", "Dry food and household supplies");
  insertLocation.run("Refrigerator", "Cold food storage");
  insertLocation.run("Laundry Room", "Cleaning and laundry products");
  insertLocation.run("Bathroom Cabinet", "Bathroom cleaning products");
}
