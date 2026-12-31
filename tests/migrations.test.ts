// The test files are plain scripts loaded with require() (better-sqlite3 does not run under bun test), so
// everything sits in one block to keep its names out of the global scope shared by the other scripts.
{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { describe, test } = require("node:test") as typeof import("node:test");
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const { getSchemaVersion, LATEST_SCHEMA_VERSION, MigrationError, migrations, runMigrations } = require("../lib/migrations.ts") as typeof import("../lib/migrations");

  function expect<T>(actual: T) {
    return { toBe: (expected: T) => assert.equal(actual, expected) };
  }

  function openMemoryDatabase() {
    const database = new Database(":memory:");
    database.pragma("foreign_keys = ON");
    return database;
  }

  // Exact schema created by the pre-versioning `migrate()` in lib/db.ts (user_version 0). Do not edit:
  // this fixture represents databases that already exist in the wild.
  const preVersioningSchema = `
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category_key TEXT NOT NULL DEFAULT 'custom',
      parent_category_id INTEGER REFERENCES categories(id),
      icon TEXT,
      is_default INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE storage_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      is_archived INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE item_types (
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

    CREATE TABLE product_variants (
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

    CREATE TABLE inventory_batches (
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

    CREATE TABLE inventory_movements (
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

    CREATE TABLE shopping_list_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_type_id INTEGER REFERENCES item_types(id) ON DELETE CASCADE,
      source TEXT NOT NULL CHECK (source IN ('auto', 'manual')),
      requested_quantity REAL NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'open',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  function createPreVersioningDatabase() {
    const database = openMemoryDatabase();
    database.exec(preVersioningSchema);
    database.exec(`
      INSERT INTO users (username, display_name, password_hash) VALUES ('tester', 'Test User', 'scrypt:salt:hash');
      INSERT INTO sessions (id, user_id, expires_at) VALUES ('session-1', 1, '2099-01-01T00:00:00.000Z');
      INSERT INTO categories (name, category_key, icon, is_default, sort_order) VALUES ('Food', 'food', 'kitchen', 1, 1);
      INSERT INTO storage_locations (name, description) VALUES ('Pantry', 'Dry food');
      INSERT INTO item_types (category_id, name, control_unit, target_quantity, minimum_quantity, default_location_id, notes)
        VALUES (1, 'Milk', 'unit', 4, 1, 1, 'Whole milk');
      INSERT INTO product_variants (item_type_id, brand, commercial_name, package_size, package_unit, barcode, preferred)
        VALUES (1, 'Farm', 'Whole milk 1L', '1', 'l', '7890000000001', 1);
      INSERT INTO inventory_batches (product_variant_id, location_id, quantity, purchase_date, expiration_date, unit_price, currency, notes)
        VALUES (1, 1, 3, '2026-01-02', '2026-02-01', 4.5, 'BRL', 'Weekly shop');
      INSERT INTO inventory_movements (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason, created_at)
        VALUES (1, 1, 'purchase', 3, 0, 3, 'Purchase', '2026-01-02 10:00:00');
      INSERT INTO shopping_list_items (item_type_id, source, requested_quantity, status, notes)
        VALUES (1, 'manual', 2, 'open', 'Buy more');
    `);
    return database;
  }

  function columnNames(database: ReturnType<typeof openMemoryDatabase>, table: string) {
    return (database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((column) => column.name);
  }

  function count(database: ReturnType<typeof openMemoryDatabase>, table: string) {
    return (database.prepare(`SELECT COUNT(*) as count FROM ${table}`).get() as { count: number }).count;
  }

  describe("versioned migrations", () => {
    test("migration 7 marks existing households complete with or without preferences", () => {
      for (const hasPreferences of [false, true]) {
        const db = openMemoryDatabase();
        runMigrations(db, migrations.slice(0, 6));
        db.exec("INSERT INTO users(username, display_name, password_hash) VALUES ('owner', 'Owner', 'hash')");
        if (hasPreferences) db.exec("INSERT INTO app_preferences(id, currency) VALUES(1, 'EUR')");
        assert.equal(runMigrations(db), LATEST_SCHEMA_VERSION);
        assert.deepEqual(db.prepare("SELECT onboarding_completed, currency FROM app_preferences").get(),
          { onboarding_completed: 1, currency: hasPreferences ? "EUR" : null });
        db.exec("UPDATE app_preferences SET onboarding_completed = 0");
        runMigrations(db);
        assert.equal(db.prepare("SELECT onboarding_completed FROM app_preferences").pluck().get(), 0);
        db.close();
      }
    });

    test("migration 7 leaves fresh households incomplete and enforces the flag", () => {
      const db = openMemoryDatabase();
      runMigrations(db);
      db.exec("INSERT INTO app_preferences(id) VALUES(1)");
      assert.equal(db.prepare("SELECT onboarding_completed FROM app_preferences").pluck().get(), 0);
      for (const flag of [-1, 2]) {
        assert.throws(() => db.prepare("UPDATE app_preferences SET onboarding_completed = ?").run(flag), /CHECK/);
      }
      db.close();
    });

    test("migration 6 preserves v5 stock and enables alerts once", () => {
      const database = createPreVersioningDatabase();
      runMigrations(database, migrations.slice(0, 5));
      const stock = database.prepare("SELECT * FROM inventory_batches").all();
      const item = database.prepare("SELECT * FROM item_types").get() as object;
      assert.equal(runMigrations(database, migrations.slice(0, 6)), 6);
      assert.deepEqual(database.prepare("SELECT * FROM item_types").get(), { ...item, notifications_enabled: 1 });
      assert.deepEqual(database.prepare("SELECT * FROM inventory_batches").all(), stock);
      database.exec("INSERT INTO app_preferences(id) VALUES(1); UPDATE item_types SET notifications_enabled=0");
      assert.equal(runMigrations(database, migrations.slice(0, 6)), 6);
      assert.equal(database.prepare("SELECT notifications_enabled FROM item_types").pluck().get(), 0);
      assert.equal(database.prepare("SELECT require_correction_reason FROM app_preferences").pluck().get(), 1);
      for (const days of [-1, 366]) {
        assert.throws(() => database.prepare("UPDATE app_preferences SET expiration_alert_days=?").run(days), /CHECK/);
      }
      assert.throws(() => database.exec("UPDATE item_types SET notifications_enabled=2"), /CHECK/);
      assert.equal(database.prepare("SELECT expiration_alert_days FROM app_preferences").pluck().get(), 7);
      database.close();
    });

    test("migrates a fresh database to the latest version", () => {
      const database = openMemoryDatabase();
      expect(getSchemaVersion(database)).toBe(0);

      expect(runMigrations(database)).toBe(LATEST_SCHEMA_VERSION);

      expect(getSchemaVersion(database)).toBe(LATEST_SCHEMA_VERSION);
      expect(columnNames(database, "inventory_movements").includes("user_id")).toBe(true);
      expect(count(database, "users")).toBe(0);
      database.close();
    });

    test("upgrades a pre-versioning database in place without losing data", () => {
      const database = createPreVersioningDatabase();
      expect(getSchemaVersion(database)).toBe(0);
      expect(columnNames(database, "inventory_movements").includes("user_id")).toBe(false);

      runMigrations(database);

      expect(getSchemaVersion(database)).toBe(LATEST_SCHEMA_VERSION);
      expect(columnNames(database, "inventory_movements").includes("user_id")).toBe(true);
      for (const table of [
        "users",
        "sessions",
        "categories",
        "storage_locations",
        "item_types",
        "product_variants",
        "inventory_batches",
        "inventory_movements",
        "shopping_list_items"
      ]) {
        expect(count(database, table)).toBe(1);
      }

      const movement = database
        .prepare(
          `SELECT movement_type as movementType, quantity_delta as delta, quantity_after as after, reason, user_id as userId, created_at as createdAt
           FROM inventory_movements`
        )
        .get() as { movementType: string; delta: number; after: number; reason: string; userId: number | null; createdAt: string };
      expect(movement.movementType).toBe("purchase");
      expect(movement.delta).toBe(3);
      expect(movement.after).toBe(3);
      expect(movement.reason).toBe("Purchase");
      expect(movement.userId).toBe(null);
      expect(movement.createdAt).toBe("2026-01-02 10:00:00");

      const batch = database.prepare("SELECT quantity, expiration_date as expirationDate, unit_price as unitPrice FROM inventory_batches").get() as {
        quantity: number;
        expirationDate: string;
        unitPrice: number;
      };
      expect(batch.quantity).toBe(3);
      expect(batch.expirationDate).toBe("2026-02-01");
      expect(batch.unitPrice).toBe(4.5);
      expect((database.prepare("SELECT password_hash as hash FROM users").get() as { hash: string }).hash).toBe("scrypt:salt:hash");
      expect((database.prepare("PRAGMA foreign_key_check").all() as unknown[]).length).toBe(0);
      database.close();
    });

    test("new movements can reference a user and a deleted user nulls the reference", () => {
      const database = createPreVersioningDatabase();
      runMigrations(database);

      database
        .prepare(
          `INSERT INTO inventory_movements (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, user_id)
           VALUES (1, 1, 'quick_consume', -1, 3, 2, 1)`
        )
        .run();
      database.prepare("DELETE FROM users WHERE id = 1").run();

      const userIds = (database.prepare("SELECT user_id as userId FROM inventory_movements ORDER BY id").all() as Array<{ userId: number | null }>).map(
        (row) => row.userId
      );
      expect(userIds.length).toBe(2);
      expect(userIds[0]).toBe(null);
      expect(userIds[1]).toBe(null);
      database.close();
    });

    test("account security migration keeps existing sessions and adds metadata and the login throttle table", () => {
      const database = createPreVersioningDatabase();
      runMigrations(database, migrations.slice(0, 3));
      expect(getSchemaVersion(database)).toBe(3);
      expect(columnNames(database, "sessions").includes("user_agent")).toBe(false);

      runMigrations(database);

      expect(columnNames(database, "sessions").includes("user_agent")).toBe(true);
      expect(columnNames(database, "sessions").includes("last_seen_at")).toBe(true);
      const session = database.prepare("SELECT id, user_id as userId, user_agent as userAgent, last_seen_at as lastSeenAt FROM sessions").get() as {
        id: string;
        userId: number;
        userAgent: string | null;
        lastSeenAt: string | null;
      };
      expect(session.id).toBe("session-1");
      expect(session.userId).toBe(1);
      expect(session.userAgent).toBe(null);
      expect(session.lastSeenAt).toBe(null);
      expect(columnNames(database, "login_throttle").join(",")).toBe("key,failures,window_started_at,locked_until");
      expect(count(database, "login_throttle")).toBe(0);
      expect((database.prepare("PRAGMA foreign_key_check").all() as unknown[]).length).toBe(0);
      database.close();
    });

    test("version 5 adds operation and reversal links, one reversal per movement, and the events table", () => {
      const database = createPreVersioningDatabase();
      runMigrations(database, migrations.slice(0, 4));
      expect(getSchemaVersion(database)).toBe(4);
      expect(columnNames(database, "inventory_movements").includes("operation_id")).toBe(false);

      runMigrations(database);

      expect(columnNames(database, "inventory_movements").includes("operation_id")).toBe(true);
      expect(columnNames(database, "inventory_movements").includes("reverses_movement_id")).toBe(true);
      expect(columnNames(database, "inventory_events").join(",")).toBe(
        "id,user_id,item_type_id,product_variant_id,batch_id,event_type,details,created_at"
      );

      // Existing movements are kept and have no operation or reversal link.
      const movement = database
        .prepare("SELECT movement_type as movementType, quantity_delta as delta, operation_id as operationId, reverses_movement_id as reverses FROM inventory_movements")
        .get() as { movementType: string; delta: number; operationId: string | null; reverses: number | null };
      expect(movement.movementType).toBe("purchase");
      expect(movement.delta).toBe(3);
      expect(movement.operationId).toBe(null);
      expect(movement.reverses).toBe(null);
      expect(count(database, "inventory_batches")).toBe(1);

      // A movement can be reversed only once, and many movements may have no reversal link.
      const insertReversal = database.prepare(
        `INSERT INTO inventory_movements (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reverses_movement_id)
         VALUES (1, 1, 'reversal', -3, 3, 0, 1)`
      );
      insertReversal.run();
      assert.throws(() => insertReversal.run());
      database.exec(
        `INSERT INTO inventory_movements (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after)
         VALUES (1, 1, 'correction', 1, 0, 1), (1, 1, 'correction', 1, 1, 2)`
      );

      database.exec(`INSERT INTO inventory_events (user_id, item_type_id, event_type, details) VALUES (1, 1, 'item_updated', '{}')`);
      expect(count(database, "inventory_events")).toBe(1);
      expect((database.prepare("PRAGMA foreign_key_check").all() as unknown[]).length).toBe(0);
      database.close();
    });

    test("running migrations again is a no-op", () => {
      const database = createPreVersioningDatabase();
      runMigrations(database);
      const schemaBefore = JSON.stringify(database.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY name").all());

      expect(runMigrations(database)).toBe(LATEST_SCHEMA_VERSION);

      expect(JSON.stringify(database.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY name").all())).toBe(schemaBefore);
      expect(count(database, "inventory_movements")).toBe(1);
      database.close();
    });

    test("refuses a database from a newer app version", () => {
      const database = openMemoryDatabase();
      database.pragma(`user_version = ${LATEST_SCHEMA_VERSION + 1}`);

      assert.throws(() => runMigrations(database), MigrationError);
      expect(getSchemaVersion(database)).toBe(LATEST_SCHEMA_VERSION + 1);
      database.close();
    });

    test("version 3 adds the version column and normalizes preferred variants before enforcing one per item", () => {
      const database = createPreVersioningDatabase();
      runMigrations(database, migrations.slice(0, 2));
      expect(getSchemaVersion(database)).toBe(2);
      expect(columnNames(database, "product_variants").includes("variant_name")).toBe(false);

      // Item 1 (Milk) already has variant 1 preferred. Item 2 (Rice, variants 3-5): all preferred.
      // Item 3 (Soap, variants 6-7): none preferred. Item 4 (Beans): only the archived variant 8 is preferred.
      // Item 5 (Salt) has no variants at all.
      database.exec(`
        INSERT INTO item_types (category_id, name) VALUES (1, 'Rice'), (1, 'Soap'), (1, 'Beans'), (1, 'Salt');
        INSERT INTO product_variants (item_type_id, brand, commercial_name, preferred, is_archived) VALUES
          (1, 'Other milk', 'Skim', 0, 0),
          (2, 'A', 'Rice A', 1, 0),
          (2, 'B', 'Rice B', 1, 0),
          (2, 'C', 'Rice C', 1, 0),
          (3, 'D', 'Soap D', 0, 0),
          (3, 'E', 'Soap E', 0, 0),
          (4, 'F', 'Beans F', 1, 1),
          (4, 'G', 'Beans G', 0, 0);
        INSERT INTO inventory_batches (product_variant_id, location_id, quantity) VALUES (8, 1, 5);
        INSERT INTO inventory_movements (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason)
          VALUES (8, 2, 'purchase', 5, 0, 5, 'Purchase');
      `);

      runMigrations(database);

      expect(getSchemaVersion(database)).toBe(LATEST_SCHEMA_VERSION);
      expect(columnNames(database, "product_variants").includes("variant_name")).toBe(true);
      const preferred = database
        .prepare("SELECT item_type_id as itemTypeId, GROUP_CONCAT(id) as ids FROM product_variants WHERE preferred = 1 GROUP BY item_type_id ORDER BY item_type_id")
        .all() as Array<{ itemTypeId: number; ids: string }>;
      // Milk keeps variant 1; Rice keeps its first preferred (3); Soap promotes its first active variant (6);
      // Beans drops the archived preferred flag and promotes its active variant (9).
      expect(preferred.map((row) => `${row.itemTypeId}:${row.ids}`).join()).toBe("1:1,2:3,3:6,4:9");
      expect(
        (database.prepare("SELECT preferred FROM product_variants WHERE is_archived = 1").get() as { preferred: number }).preferred
      ).toBe(0);

      // Data is preserved and the existing variant's new column starts empty.
      expect(count(database, "product_variants")).toBe(9);
      expect(count(database, "inventory_batches")).toBe(2);
      expect(count(database, "inventory_movements")).toBe(2);
      expect((database.prepare("SELECT variant_name as name FROM product_variants WHERE id = 1").get() as { name: string | null }).name).toBe(null);
      expect((database.prepare("SELECT barcode FROM product_variants WHERE id = 1").get() as { barcode: string }).barcode).toBe("7890000000001");

      // The partial unique index now rejects a second preferred variant but allows other items to differ.
      assert.throws(() => database.prepare("UPDATE product_variants SET preferred = 1 WHERE id = 4").run(), /UNIQUE/);
      database.prepare("UPDATE product_variants SET preferred = 0 WHERE id = 3").run();
      database.prepare("UPDATE product_variants SET preferred = 1 WHERE id = 4").run();
      expect((database.prepare("PRAGMA foreign_key_check").all() as unknown[]).length).toBe(0);
      database.close();
    });
  });

  describe("migration runner", () => {
    test("rolls back a failing migration and keeps the previous version", () => {
      const database = openMemoryDatabase();
      const list = [
        { version: 1, name: "create notes", up: (target: typeof database) => target.exec("CREATE TABLE notes (id INTEGER PRIMARY KEY)") },
        {
          version: 2,
          name: "broken",
          up: (target: typeof database) => {
            target.exec("CREATE TABLE half_done (id INTEGER PRIMARY KEY)");
            throw new Error("boom");
          }
        }
      ];

      assert.throws(() => runMigrations(database, list), /boom/);

      expect(getSchemaVersion(database)).toBe(1);
      expect(columnNames(database, "notes").length).toBe(1);
      expect(columnNames(database, "half_done").length).toBe(0);
      database.close();
    });

    test("appended migrations run once after already applied ones", () => {
      const database = openMemoryDatabase();
      const first = { version: 1, name: "create notes", up: (target: typeof database) => target.exec("CREATE TABLE notes (id INTEGER PRIMARY KEY)") };
      const second = { version: 2, name: "add body", up: (target: typeof database) => target.exec("ALTER TABLE notes ADD COLUMN body TEXT") };

      runMigrations(database, [first]);
      runMigrations(database, [first, second]);
      runMigrations(database, [first, second]);

      expect(getSchemaVersion(database)).toBe(2);
      expect(columnNames(database, "notes").join(",")).toBe("id,body");
      database.close();
    });

    test("rejects misnumbered migrations", () => {
      const database = openMemoryDatabase();
      assert.throws(() => runMigrations(database, [{ version: 2, name: "skips one", up: () => {} }]), MigrationError);
      expect(getSchemaVersion(database)).toBe(0);
      database.close();
    });

    test("table rebuilds can disable foreign keys and are checked before commit", () => {
      const database = openMemoryDatabase();
      const setup = {
        version: 1,
        name: "parent and child",
        up: (target: typeof database) =>
          target.exec(`
            CREATE TABLE parents (id INTEGER PRIMARY KEY, name TEXT);
            CREATE TABLE children (id INTEGER PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES parents(id) ON DELETE CASCADE);
            INSERT INTO parents (id, name) VALUES (1, 'a');
            INSERT INTO children (id, parent_id) VALUES (1, 1);
          `)
      };
      const rebuild = {
        version: 2,
        name: "rebuild parents",
        disableForeignKeys: true,
        up: (target: typeof database) =>
          target.exec(`
            CREATE TABLE parents_new (id INTEGER PRIMARY KEY, name TEXT, note TEXT);
            INSERT INTO parents_new (id, name) SELECT id, name FROM parents;
            DROP TABLE parents;
            ALTER TABLE parents_new RENAME TO parents;
          `)
      };
      const broken = {
        version: 3,
        name: "orphan child",
        disableForeignKeys: true,
        up: (target: typeof database) => target.exec("INSERT INTO children (id, parent_id) VALUES (2, 99)")
      };

      runMigrations(database, [setup, rebuild]);
      expect(count(database, "children")).toBe(1);
      expect(columnNames(database, "parents").join(",")).toBe("id,name,note");
      expect(database.pragma("foreign_keys", { simple: true })).toBe(1);

      assert.throws(() => runMigrations(database, [setup, rebuild, broken]), MigrationError);
      expect(getSchemaVersion(database)).toBe(2);
      expect(count(database, "children")).toBe(1);
      expect(database.pragma("foreign_keys", { simple: true })).toBe(1);
      database.close();
    });
  });
}
