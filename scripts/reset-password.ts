import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";
import Database from "better-sqlite3";
import { AccountError, resetUserPassword } from "../lib/account.ts";
import { enableWalMode } from "../lib/db-startup.ts";
import { runMigrations } from "../lib/migrations.ts";

function options() {
  try {
    return parseArgs({ allowPositionals: false, options: { username: { type: "string" }, stdin: { type: "boolean" } } }).values;
  } catch {
    throw new Error("Use [--username <name>] and the interactive prompt or --stdin. Password arguments leak through shell history and process lists.");
  }
}

async function readPassword(fromStdin: boolean) {
  if (fromStdin) {
    let password = "";
    for await (const chunk of process.stdin.setEncoding("utf8")) password += chunk;
    return password.replace(/\r?\n$/, "");
  }
  if (!process.stdin.isTTY) throw new Error("Use --stdin to read a password without a terminal.");
  // Readline handles terminal editing in raw mode. Discard its echo, including redraws.
  const output = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const terminal = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  const controller = new AbortController();
  terminal.on("SIGINT", () => controller.abort());
  terminal.on("close", () => controller.abort());
  try {
    process.stderr.write("New password: ");
    const password = await terminal.question("", { signal: controller.signal });
    process.stderr.write("\nConfirm password: ");
    const confirmation = await terminal.question("", { signal: controller.signal });
    if (password !== confirmation) throw new Error("Passwords do not match.");
    return password;
  } finally {
    terminal.close();
    process.stderr.write("\n");
  }
}

async function main() {
  const args = options();
  const db = new Database(process.env.DATABASE_PATH || "data/homestock.db", { fileMustExist: true });
  try {
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");
    enableWalMode(db);
    runMigrations(db);
    const newPassword = await readPassword(Boolean(args.stdin));
    const result = resetUserPassword(db, { username: args.username, newPassword });
    console.log(`Password reset for ${result.username}. Revoked ${result.revokedSessions} sessions.`);
  } finally {
    db.close();
  }
}

main().catch(error => {
  console.error(error instanceof AccountError ? "Password must contain 8 to 200 characters." : error.message);
  process.exitCode = 1;
});
