import Database from "better-sqlite3";
import { zipSync } from "fflate";
import { crc32, inflateRawSync } from "node:zlib";
import {
  closeSync, constants, copyFileSync, lstatSync, readlinkSync, symlinkSync, existsSync, fstatSync, mkdirSync, mkdtempSync, openSync, readFileSync,
  readdirSync, renameSync, rmSync, statSync, writeFileSync
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { getSchemaVersion, LATEST_SCHEMA_VERSION, runMigrations } from "./migrations.ts";

const MB = 1024 ** 2;
export const maxBackupBytes = 50 * MB;
const maxExpanded = 150 * MB;
const maxFiles = 2000;
const imageName = /^[0-9a-f-]+\.webp$/i;
export class NewerBackupError extends Error {}

function check(valid: unknown): asserts valid {
  if (!valid) throw new Error("Invalid or oversized HomeStock backup");
}

function checkImage(data: Buffer) {
  check(data.length <= 5 * MB && data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP");
}

export async function createBackup(database: Database.Database, uploadsDir: string) {
  const temp = mkdtempSync(join(tmpdir(), "homestock-"));
  try {
    const snapshot = join(temp, "homestock.db");
    await database.backup(snapshot);
    check(statSync(snapshot).size <= maxExpanded);
    const files: Record<string, Buffer> = { "homestock.db": readFileSync(snapshot) };
    let total = files["homestock.db"].length;
    let uploadCount = 0;
    if (existsSync(uploadsDir)) {
      for (const entry of readdirSync(uploadsDir, { withFileTypes: true })) {
        if (!entry.isFile() || !imageName.test(entry.name)) continue;
        const fd = openSync(join(uploadsDir, entry.name), constants.O_RDONLY | constants.O_NOFOLLOW);
        try {
          const info = fstatSync(fd);
          check(info.isFile() && info.size <= 5 * MB && total + info.size <= maxExpanded);
          const data = readFileSync(fd);
          checkImage(data);
          total += data.length;
          uploadCount++;
          check(uploadCount <= maxFiles - 2);
          files["uploads/" + entry.name] = data;
        } finally {
          closeSync(fd);
        }
      }
    }
    files["manifest.json"] = Buffer.from(JSON.stringify({
      format: "homestock-backup", version: 1, schemaVersion: getSchemaVersion(database),
      createdAt: new Date().toISOString(), uploadCount
    }));
    check(total + files["manifest.json"].length <= maxExpanded);
    const archive = zipSync(files);
    check(archive.length <= maxBackupBytes);
    return archive;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

// Accept only our ZIP32 dialect. Check local and central records before using a name,
// and bound actual inflate output independently of the sizes supplied by the archive.
function unpack(zip: Buffer) {
  const end = zip.length - 22;
  check(end >= 0 && zip.length <= maxBackupBytes && zip.readUInt32LE(end) === 0x06054b50);
  const count = zip.readUInt16LE(end + 10);
  check(zip.readUInt32LE(end + 4) === 0 && zip.readUInt16LE(end + 8) === count && zip.readUInt16LE(end + 20) === 0);
  let cursor = zip.readUInt32LE(end + 16);
  const directory = cursor;
  check(count <= maxFiles && directory + zip.readUInt32LE(end + 12) === end);
  const files = new Map<string, Buffer>();
  const names = new Set<string>();
  let remaining = maxExpanded;
  let local = 0;
  for (let i = 0; i < count; i++) {
    check(zip.readUInt32LE(cursor) === 0x02014b50 && zip.readUInt32LE(cursor + 42) === local);
    check(zip.readUInt32LE(local) === 0x04034b50 && zip.subarray(local + 6, local + 28).equals(zip.subarray(cursor + 8, cursor + 30)));
    const method = zip.readUInt16LE(cursor + 10);
    const packed = zip.readUInt32LE(cursor + 20);
    const size = zip.readUInt32LE(cursor + 24);
    const length = zip.readUInt16LE(cursor + 28);
    const name = zip.toString("latin1", cursor + 46, cursor + 46 + length);
    check(name === zip.toString("latin1", local + 30, local + 30 + length) && !names.has(name.toLowerCase()));
    names.add(name.toLowerCase());
    const limit = name === "manifest.json" ? 4096 : name === "homestock.db" ? maxExpanded :
      /^uploads\/[0-9a-f-]+\.webp$/i.test(name) ? 5 * MB : 0;
    check(size > 0 && size <= limit && size <= remaining && (method === 0 || method === 8));
    check(!(zip.readUInt16LE(cursor + 8) & 9) && (zip.readUInt16LE(cursor + 40) & 0xf000) !== 0xa000);
    const start = local + 30 + length + zip.readUInt16LE(local + 28);
    local = start + packed;
    check(local <= directory);
    const raw = zip.subarray(start, local);
    const data = method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: size });
    check(data.length === size && crc32(data) === zip.readUInt32LE(cursor + 16));
    if (name.startsWith("uploads/")) checkImage(data);
    files.set(name, data);
    remaining -= size;
    cursor += 46 + length + zip.readUInt16LE(cursor + 30) + zip.readUInt16LE(cursor + 32);
  }
  check(cursor === end && local === directory);
  const manifest = JSON.parse(files.get("manifest.json")?.toString() ?? "null");
  const db = files.get("homestock.db");
  check(manifest?.format === "homestock-backup" && manifest.version === 1 && manifest.uploadCount === count - 2);
  check(typeof manifest.createdAt === "string" && Number.isFinite(Date.parse(manifest.createdAt)));
  check(db?.toString("latin1", 0, 16) === "SQLite format 3\0");
  files.delete("manifest.json");
  files.delete("homestock.db");
  return { db, files, version: manifest.schemaVersion };
}

function validateSnapshot(path: string, version: number) {
  const staged = new Database(path, { fileMustExist: true });
  try {
    staged.pragma("trusted_schema = OFF");
    const schema = getSchemaVersion(staged);
    if (schema > LATEST_SCHEMA_VERSION || version > LATEST_SCHEMA_VERSION) throw new NewerBackupError("Update HomeStock first");
    check(schema >= 1 && schema === version);
    check(!staged.prepare("SELECT 1 FROM sqlite_master WHERE type IN ('trigger','view') OR upper(sql) LIKE 'CREATE VIRTUAL%'").get());
    check(!staged.prepare("SELECT 1 FROM pragma_table_list WHERE type IN ('virtual','shadow')").get());
    check(staged.pragma("integrity_check", { simple: true }) === "ok");
    runMigrations(staged);
    check(!staged.prepare("PRAGMA foreign_key_check").get());
    const users = staged.prepare("SELECT username, password_hash FROM users").iterate() as Iterable<{ username: string; password_hash: string }>;
    let usable = false;
    for (const user of users) {
      if (typeof user.username === "string" && user.username.trim() && typeof user.password_hash === "string" &&
          /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/.test(user.password_hash)) {
        usable = true;
        break;
      }
    }
    check(usable);
  } finally {
    staged.close();
  }
}

function identifier(name: string) {
  return '"' + name.replaceAll('"', '""') + '"';
}

function copyTables(database: Database.Database) {
  // Only interpolate names obtained from our own schema. Missing tables or
  // columns after migration would silently discard data, so fail closed.
  const tables = database.prepare("SELECT name FROM main.sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*'").pluck().all() as string[];
  if (database.prepare("SELECT 1 FROM main.sqlite_master WHERE name='sqlite_sequence'").get()) tables.push("sqlite_sequence");
  for (const table of tables) {
    const columns = database.prepare("SELECT name FROM pragma_table_info(?, 'main')").pluck().all(table) as string[];
    const source = database.prepare("SELECT name FROM pragma_table_info(?, 'restore_src')").pluck().all(table);
    check(columns.length && columns.every(column => source.includes(column)));
    const list = columns.map(identifier).join(",");
    database.exec(`DELETE FROM main.${identifier(table)};
      INSERT INTO main.${identifier(table)} (${list}) SELECT ${list} FROM restore_src.${identifier(table)}`);
  }
  check(!database.prepare("PRAGMA main.foreign_key_check").get());
}

function moveFile(source: string, destination: string) {
  try {
    renameSync(source, destination);
    return;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
  }
  // Preserve links without reading their targets across Docker volumes.
  if (lstatSync(source).isSymbolicLink()) symlinkSync(readlinkSync(source), destination);
  else copyFileSync(source, destination, constants.COPYFILE_EXCL);
  try {
    rmSync(source);
  } catch (error) {
    rmSync(destination);
    throw error;
  }
}

export function restoreBackup(database: Database.Database, uploadsDir: string, archive: Uint8Array) {
  check(archive.byteLength <= maxBackupBytes);
  const { db, files, version } = unpack(Buffer.from(archive.buffer, archive.byteOffset, archive.byteLength));
  const temp = mkdtempSync(join(tmpdir(), "homestock-"));
  let retain = false;
  try {
    const path = join(temp, "homestock.db");
    writeFileSync(path, db);
    validateSnapshot(path, version);
    mkdirSync(uploadsDir, { recursive: true });
    const work = mkdtempSync(join(temp, "images-"));
    const moved: string[] = [];
    const installed: string[] = [];
    mkdirSync(join(work, "new"));
    for (const [key, bytes] of files) writeFileSync(join(work, "new", key.slice(8)), bytes);
    database.pragma("foreign_keys = OFF");
    try {
      database.prepare("ATTACH DATABASE ? AS restore_src").run(path);
      try {
        database.transaction(() => {
          copyTables(database);
          for (const entry of readdirSync(uploadsDir, { withFileTypes: true })) {
            if (!/\.webp$/i.test(entry.name)) continue;
            check(entry.isFile() || entry.isSymbolicLink());
            moveFile(join(uploadsDir, entry.name), join(work, entry.name));
            moved.push(entry.name);
          }
          for (const key of files.keys()) {
            const name = key.slice(8);
            moveFile(join(work, "new", name), join(uploadsDir, name));
            installed.push(name);
          }
        }).immediate();
      } catch (error) {
        retain = true;
        for (const name of installed) rmSync(join(uploadsDir, name));
        for (const name of moved) moveFile(join(work, name), join(uploadsDir, name));
        retain = false;
        throw error;
      } finally {
        database.exec("DETACH DATABASE restore_src");
      }
    } finally {
      database.pragma("foreign_keys = ON");
    }
  } finally {
    // Keep the private recovery copy if rollback itself failed.
    if (!retain) rmSync(temp, { recursive: true, force: true });
  }
}
