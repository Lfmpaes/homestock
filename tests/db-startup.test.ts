{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { test } = require("node:test") as typeof import("node:test");
  const { spawn } = require("node:child_process") as typeof import("node:child_process");
  const { mkdtempSync, rmSync } = require("node:fs") as typeof import("node:fs");
  const { tmpdir } = require("node:os") as typeof import("node:os");
  const path = require("node:path") as typeof import("node:path");
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");

  const PROCESSES = 4;
  const ROUNDS = 12;

  // Same startup sequence as lib/db.ts. Each process opens every file at an agreed time, so they collide.
  const worker = `
    const Database = require("better-sqlite3");
    const { enableWalMode, seedDefaults } = require("./lib/db-startup.ts");
    const { runMigrations } = require("./lib/migrations.ts");
    process.stdout.write("ready");
    process.stdin.once("data", (data) => {
      const { files, startAt } = JSON.parse(data);
      files.forEach((file, round) => {
        while (Date.now() < startAt + round * 100);
        const database = new Database(file);
        enableWalMode(database);
        database.pragma("foreign_keys = ON");
        runMigrations(database);
        seedDefaults(database);
        database.close();
      });
      process.exit(0);
    });
  `;

  test("several processes can start on the same new database at once", async () => {
    const directory = mkdtempSync(path.join(tmpdir(), "homestock-startup-test-"));
    try {
      const files = Array.from({ length: ROUNDS }, (_, round) => path.join(directory, `${round}.db`));
      const workers = Array.from({ length: PROCESSES }, () => {
        const child = spawn(process.execPath, ["--experimental-strip-types", "-e", worker], { stdio: ["pipe", "pipe", "pipe"] });
        let errors = "";
        child.stderr.on("data", (chunk) => (errors += chunk));
        return {
          child,
          ready: new Promise((resolve) => child.stdout.once("data", resolve)),
          done: new Promise<{ code: number | null; errors: string }>((resolve) => child.on("close", (code) => resolve({ code, errors })))
        };
      });
      await Promise.all(workers.map((entry) => Promise.race([entry.ready, entry.done])));
      const message = JSON.stringify({ files, startAt: Date.now() + 100 });
      for (const { child } of workers) child.stdin.write(message);
      for (const { code, errors } of await Promise.all(workers.map((entry) => entry.done))) assert.equal(code, 0, errors);

      for (const file of files) {
        const database = new Database(file, { readonly: true });
        assert.equal(database.pragma("journal_mode", { simple: true }), "wal");
        assert.deepEqual(database.prepare("SELECT COUNT(*) as total, COUNT(DISTINCT name) as names FROM categories").get(), { total: 8, names: 8 });
        assert.deepEqual(database.prepare("SELECT COUNT(*) as total FROM storage_locations").get(), { total: 4 });
        database.close();
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
}
