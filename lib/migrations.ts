import type Database from "better-sqlite3";

// Versioned schema migrations. The applied version lives in SQLite's `PRAGMA user_version`.
//
// To change the schema, append one entry to `migrations` with the next number. Never edit or reorder a
// shipped migration: installed databases have already run it. Every migration needs an upgrade test in
// `tests/migrations.test.ts`. This module must not import `lib/db.ts` so tests can run it on any Database.

export type Migration = {
  version: number;
  name: string;
  up: (database: Database.Database) => void;
  // Set for table rebuilds that SQLite cannot do with ALTER. Foreign key enforcement is switched off around
  // the migration (the pragma cannot change inside a transaction) and `foreign_key_check` must pass before commit.
  disableForeignKeys?: boolean;
};

export class MigrationError extends Error {}

export const migrations: Migration[] = [
  {
    // Baseline: the schema as shipped before versioned migrations. Databases created by the old
    // `migrate()` already have these tables (user_version 0), so every statement is IF NOT EXISTS and
    // simply stamps them as version 1. Fresh databases get the full schema.
    version: 1,
    name: "baseline schema",
    up(database) {
      database.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category_key TEXT NOT NULL DEFAULT 'custom',
        parent_category_id INTEGER REFERENCES categories(id),
        icon TEXT,
        is_default INTEGER NOT NULL DEFAULT 0,
        is_archived INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS storage_locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        is_archived INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS item_types (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER NOT NULL REFERENCES categories(id),
        name TEXT NOT NULL,
        control_unit TEXT NOT NULL DEFAULT 'unit',
        target_quantity REAL,
        minimum_quantity REAL,
        default_location_id INTEGER REFERENCES storage_locations(id),
        image_path TEXT,
        notes TEXT,
        is_archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS product_variants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_type_id INTEGER NOT NULL REFERENCES item_types(id) ON DELETE CASCADE,
        brand TEXT,
        commercial_name TEXT NOT NULL,
        package_size TEXT,
        package_unit TEXT,
        barcode TEXT,
        image_path TEXT,
        preferred INTEGER NOT NULL DEFAULT 0,
        notes TEXT,
        is_archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS inventory_batches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
        location_id INTEGER REFERENCES storage_locations(id),
        quantity REAL NOT NULL DEFAULT 0 CHECK (quantity >= 0),
        purchase_date TEXT,
        expiration_date TEXT,
        unit_price REAL,
        currency TEXT,
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS inventory_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_variant_id INTEGER NOT NULL REFERENCES product_variants(id),
        batch_id INTEGER REFERENCES inventory_batches(id),
        movement_type TEXT NOT NULL,
        quantity_delta REAL NOT NULL,
        quantity_before REAL NOT NULL,
        quantity_after REAL NOT NULL,
        reason TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS shopping_list_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_type_id INTEGER REFERENCES item_types(id) ON DELETE CASCADE,
        source TEXT NOT NULL CHECK (source IN ('auto', 'manual')),
        requested_quantity REAL NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'open',
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      `);
    }
  },
  {
    // Records who made each movement. Nullable: movements written before this migration, and movements
    // whose user was deleted, have no responsible user.
    version: 2,
    name: "inventory movement user",
    up(database) {
      database.exec("ALTER TABLE inventory_movements ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL");
    }
  },
  {
    // Product variants: a column for the flavor, scent, or version (PRD FR-05) and exactly one preferred
    // active variant per item. Existing databases may have 0 or several preferred rows, so normalize first:
    // keep the lowest-id preferred active variant, or the lowest-id active variant when none is preferred
    // (the same variant the old fallback chose), and clear the flag on archived variants. Then a partial
    // unique index makes a second preferred variant impossible.
    version: 3,
    name: "product variant version and single preferred variant",
    up(database) {
      database.exec("ALTER TABLE product_variants ADD COLUMN variant_name TEXT");

      const itemTypeIds = database.prepare("SELECT DISTINCT item_type_id as id FROM product_variants").all() as Array<{ id: number }>;
      const pickPreferred = database.prepare(
        "SELECT id FROM product_variants WHERE item_type_id = ? AND is_archived = 0 ORDER BY preferred DESC, id ASC LIMIT 1"
      );
      const clearPreferred = database.prepare("UPDATE product_variants SET preferred = 0 WHERE item_type_id = ? AND preferred = 1");
      const setPreferred = database.prepare("UPDATE product_variants SET preferred = 1 WHERE id = ?");
      for (const { id: itemTypeId } of itemTypeIds) {
        const chosen = pickPreferred.get(itemTypeId) as { id: number } | undefined;
        clearPreferred.run(itemTypeId);
        if (chosen) setPreferred.run(chosen.id);
      }

      database.exec("CREATE UNIQUE INDEX idx_product_variants_one_preferred ON product_variants(item_type_id) WHERE preferred = 1");
    }
  },
  {
    // Account security (WP8). Sessions gain display metadata for the "active sessions" list, and failed
    // login attempts are throttled with counters stored in SQLite (see lib/account.ts). Existing sessions
    // keep NULL metadata and are shown as an unknown device.
    version: 4,
    name: "account security",
    up(database) {
      database.exec(`
        ALTER TABLE sessions ADD COLUMN user_agent TEXT;
        ALTER TABLE sessions ADD COLUMN last_seen_at TEXT;

        CREATE TABLE login_throttle (
          key TEXT PRIMARY KEY,
          failures INTEGER NOT NULL DEFAULT 0,
          window_started_at INTEGER NOT NULL,
          locked_until INTEGER
        );
      `);
    }
  },
  {
    // Batches and audit-safe corrections (WP3). Movements gain an operation id (rows written together, such as
    // the two sides of a transfer, so they are shown and reversed as one) and a link to the movement they
    // reverse; a partial unique index makes a second reversal of the same movement impossible. Non-stock
    // changes (targets, minimums, product details, batch details) go to the separate `inventory_events`
    // table, with the changed fields stored as JSON. Existing movements keep NULL operation and reversal links.
    version: 5,
    name: "operations, reversals, and audit events",
    up(database) {
      database.exec(`
        ALTER TABLE inventory_movements ADD COLUMN operation_id TEXT;
        ALTER TABLE inventory_movements ADD COLUMN reverses_movement_id INTEGER REFERENCES inventory_movements(id);

        CREATE INDEX idx_inventory_movements_operation ON inventory_movements(operation_id) WHERE operation_id IS NOT NULL;
        CREATE INDEX idx_inventory_movements_batch ON inventory_movements(batch_id);
        CREATE UNIQUE INDEX idx_inventory_movements_reverses ON inventory_movements(reverses_movement_id) WHERE reverses_movement_id IS NOT NULL;

        CREATE TABLE inventory_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          item_type_id INTEGER NOT NULL REFERENCES item_types(id),
          product_variant_id INTEGER REFERENCES product_variants(id),
          batch_id INTEGER REFERENCES inventory_batches(id),
          event_type TEXT NOT NULL,
          details TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX idx_inventory_events_item ON inventory_events(item_type_id, id);
      `);
    }
  },
  {
    version: 6,
    name: "Household preferences and item alerts",
    up(database) {
      database.exec(`
        CREATE TABLE app_preferences (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          currency TEXT,
          time_zone TEXT,
          expiration_alert_days INTEGER NOT NULL DEFAULT 7 CHECK (expiration_alert_days BETWEEN 0 AND 365),
          require_correction_reason INTEGER NOT NULL DEFAULT 1 CHECK (require_correction_reason IN (0, 1)),
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        ALTER TABLE item_types ADD COLUMN notifications_enabled INTEGER NOT NULL DEFAULT 1 CHECK (notifications_enabled IN (0, 1));
      `);
    }
  },
  {
    version: 7,
    name: "onboarding status",
    up(database) {
      database.exec(`ALTER TABLE app_preferences ADD COLUMN onboarding_completed INTEGER NOT NULL DEFAULT 0
        CHECK (onboarding_completed IN (0, 1))`);
      if (database.prepare("SELECT 1 FROM users LIMIT 1").get()) {
        database.exec(`INSERT INTO app_preferences (id, onboarding_completed) VALUES (1, 1)
          ON CONFLICT(id) DO UPDATE SET onboarding_completed = 1`);
      }
    }
  }
];

export const LATEST_SCHEMA_VERSION = migrations[migrations.length - 1].version;

export function getSchemaVersion(database: Database.Database) {
  return database.pragma("user_version", { simple: true }) as number;
}

// Applies every pending migration in order, each in its own transaction that also stamps the new version.
// Safe to call on every startup and from several processes at once (for example parallel `next build`
// workers): the version is re-read inside an immediate transaction, so a migration never runs twice.
export function runMigrations(database: Database.Database, list: Migration[] = migrations) {
  const latest = list[list.length - 1]?.version ?? 0;
  const startVersion = getSchemaVersion(database);
  if (startVersion > latest) {
    throw new MigrationError(
      `Database schema version ${startVersion} is newer than this app supports (${latest}). Update HomeStock before opening this database.`
    );
  }

  list.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new MigrationError(`Migration "${migration.name}" must be numbered ${index + 1}, not ${migration.version}.`);
    }
  });

  for (const migration of list) {
    if (getSchemaVersion(database) >= migration.version) continue;

    const foreignKeysWereOn = database.pragma("foreign_keys", { simple: true }) === 1;
    if (migration.disableForeignKeys && foreignKeysWereOn) database.pragma("foreign_keys = OFF");

    try {
      database
        .transaction(() => {
          if (getSchemaVersion(database) >= migration.version) return;
          migration.up(database);
          if (migration.disableForeignKeys && (database.pragma("foreign_key_check") as unknown[]).length > 0) {
            throw new MigrationError(`Migration ${migration.version} (${migration.name}) left foreign key violations.`);
          }
          database.pragma(`user_version = ${migration.version}`);
        })
        .immediate();
    } finally {
      if (migration.disableForeignKeys && foreignKeysWereOn) database.pragma("foreign_keys = ON");
    }
  }

  return getSchemaVersion(database);
}
