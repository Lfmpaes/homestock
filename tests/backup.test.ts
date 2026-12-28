import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, readdirSync, symlinkSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Database from "better-sqlite3";
import { unzipSync, zipSync } from "fflate";
import { createBackup, restoreBackup, NewerBackupError } from "../lib/backup.ts";
import { runMigrations, migrations, LATEST_SCHEMA_VERSION, getSchemaVersion } from "../lib/migrations.ts";

const webp = Buffer.from("RIFF0000WEBPtest");
function fixture(t: TestContext, version = LATEST_SCHEMA_VERSION) {
  const root = mkdtempSync(join(tmpdir(), "wp9-test-"));
  const db = new Database(join(root, "live.db"));
  t.after(() => {
    db.close();
    rmSync(root, { recursive: true, force: true });
  });
  db.pragma("journal_mode=WAL");
  runMigrations(db, migrations.slice(0, version));
  db.exec(`INSERT INTO users(username,display_name,password_hash) VALUES('owner','Owner','scrypt:${'a'.repeat(32)}:${'b'.repeat(128)}');
    INSERT INTO sessions(id,user_id,expires_at) VALUES('test',1,'2030-01-01');
    INSERT INTO categories(name) VALUES('Food');
    INSERT INTO storage_locations(name) VALUES('Pantry');
    INSERT INTO item_types(category_id,name) VALUES(1,'Rice');
    INSERT INTO product_variants(item_type_id,commercial_name,preferred) VALUES(1,'Rice',1);
    INSERT INTO inventory_batches(product_variant_id,location_id,quantity) VALUES(1,1,2);
    INSERT INTO inventory_movements(product_variant_id,batch_id,movement_type,quantity_delta,quantity_before,quantity_after)
      VALUES(1,1,'initial_stock',2,0,2);
    INSERT INTO shopping_list_items(item_type_id,source) VALUES(1,'manual');`);
  const dir = join(root, "uploads");
  mkdirSync(dir);
  writeFileSync(join(dir, "a-b.webp"), webp);
  return { db, dir };
}

test("live WAL round trip restores every table, sequences, images and removes orphans", async t => {
  const { db, dir } = fixture(t);
  db.exec(`INSERT INTO inventory_events(item_type_id,event_type) VALUES(1,'changed');
    INSERT INTO login_throttle(key,window_started_at) VALUES('key',1);
    UPDATE sqlite_sequence SET seq=40 WHERE name='users'`);
  symlinkSync(join(dir, "a-b.webp"), join(dir, "f.webp"));
  mkdirSync(join(dir, "subdir"));
  writeFileSync(join(dir, "keep.txt"), "keep");
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").pluck().all();
  const snapshot = () => tables.map(name => db.prepare(`SELECT * FROM "${name}"`).all());
  const before = snapshot();
  const zip = await createBackup(db, dir);
  assert.deepEqual(Object.keys(unzipSync(zip)).sort(), ["homestock.db", "manifest.json", "uploads/a-b.webp"]);
  db.pragma("foreign_keys=OFF");
  for (const name of tables) db.exec(`DELETE FROM "${name}"`);
  db.pragma("foreign_keys=ON");
  writeFileSync(join(dir, "a-b.webp"), "changed");
  writeFileSync(join(dir, "abc.webp"), "orphan");
  restoreBackup(db, dir, zip);
  assert.deepEqual(snapshot(), before);
  assert.deepEqual(readdirSync(dir).sort(), ["a-b.webp", "keep.txt", "subdir"]);
  assert.deepEqual(readFileSync(join(dir, "a-b.webp")), webp);
  assert.equal(db.pragma("journal_mode", { simple: true }), "wal");
  assert.equal(db.pragma("foreign_keys", { simple: true }), 1);
  assert.equal(db.prepare("INSERT INTO users(username,display_name,password_hash) VALUES('next','Next','x')").run().lastInsertRowid, 41);
});

test("migrates older backups before copying into the current schema", async t => {
  const old = fixture(t, 3);
  const live = fixture(t);
  old.db.exec("UPDATE item_types SET name='Old rice'");
  restoreBackup(live.db, live.dir, await createBackup(old.db, old.dir));
  assert.equal(getSchemaVersion(live.db), LATEST_SCHEMA_VERSION);
  assert.equal(live.db.prepare("SELECT name FROM item_types").pluck().get(), "Old rice");
  assert.deepEqual(live.db.prepare("SELECT operation_id FROM inventory_movements").get(), { operation_id: null });
});

test("rejects unsafe paths, bad signatures, corrupt ZIPs, excessive counts and forged expansion sizes", async t => {
  const { db, dir } = fixture(t);
  const zip = await createBackup(db, dir);
  const files = unzipSync(zip);
  db.exec("UPDATE users SET username='unchanged'");
  const reject = (archive: Uint8Array) => {
    assert.throws(() => restoreBackup(db, dir, archive));
    assert.equal(db.prepare("SELECT username FROM users").pluck().get(), "unchanged");
    assert.deepEqual(readFileSync(join(dir, "a-b.webp")), webp);
  };
  for (const name of ["../a.webp", "/a.webp", "\\a.webp", "uploads/../a.webp", "uploads/a.txt", "uploads/A-B.webp"]) {
    reject(zipSync({ ...files, [name]: webp }));
  }
  reject(zipSync({ ...files, "uploads/a-b.webp": Buffer.from("bad") }));
  reject(zipSync({ ...files, "homestock.db": Buffer.from("bad") }));
  reject(zipSync({ ...files, "homestock.db": Buffer.from("SQLite format 3\0invalid") }));
  reject(zip.slice(0, -5));
  const bomb = Buffer.from(zip);
  const central = bomb.readUInt32LE(bomb.length - 6);
  for (const size of [151 * 1024 ** 2, 10]) {
    bomb.writeUInt32LE(size, 22);
    bomb.writeUInt32LE(size, central + 24);
    reject(bomb);
  }
  bomb.writeUInt16LE(2001, bomb.length - 12);
  reject(bomb);
});

test("newer, empty, incomplete and inconsistent databases leave live state untouched", async t => {
  const { db, dir } = fixture(t);
  for (const sql of ["PRAGMA user_version=99", "UPDATE users SET password_hash='bad'", "UPDATE users SET username='   '", "DELETE FROM sessions; DELETE FROM users", "DROP TABLE login_throttle",
    "UPDATE inventory_batches SET location_id=999"]) {
    const source = fixture(t);
    source.db.pragma("foreign_keys=OFF");
    source.db.exec("UPDATE users SET username='different';" + sql);
    const zip = await createBackup(source.db, source.dir);
    assert.throws(() => restoreBackup(db, dir, zip), sql.startsWith("PRAGMA") ? NewerBackupError : Error);
    assert.equal(db.prepare("SELECT username FROM users").pluck().get(), "owner");
    assert.equal(db.pragma("foreign_keys", { simple: true }), 1);
    assert.equal(db.prepare("SELECT count(*) FROM pragma_database_list WHERE name='restore_src'").pluck().get(), 0);
  }
});

test("an image installation failure rolls back SQL and puts original files back", async t => {
  const { db, dir } = fixture(t);
  const zip = await createBackup(db, dir);
  db.exec("UPDATE users SET username='current'");
  writeFileSync(join(dir, "a-b.webp"), "current");
  mkdirSync(join(dir, "z.webp"));
  assert.throws(() => restoreBackup(db, dir, zip));
  assert.equal(db.prepare("SELECT username FROM users").pluck().get(), "current");
  assert.equal(readFileSync(join(dir, "a-b.webp"), "utf8"), "current");
  assert.deepEqual(readdirSync(dir).sort(), ["a-b.webp", "z.webp"]);
  assert.equal(db.pragma("foreign_keys", { simple: true }), 1);
});
