// Account and session domain tests (WP8) against a real migrated in-memory database. Loaded with require()
// like the other test scripts, so everything sits in one block to keep names out of the shared global scope.
{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { readdirSync, readFileSync, statSync } = require("fs") as typeof import("fs");
  const path = require("path") as typeof import("path");
  const { describe, test } = require("node:test") as typeof import("node:test");
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const { runMigrations } = require("../lib/migrations.ts") as typeof import("../lib/migrations");
  const account = require("../lib/account.ts") as typeof import("../lib/account");
  const {
    AccountError,
    CLIENT_MAX_FAILURES,
    LOGIN_LOCKOUT_MS,
    LOGIN_MAX_FAILURES,
    SESSION_TOUCH_INTERVAL_MS,
    authenticate,
    changePassword,
    createFirstUser,
    createSessionRecord,
    deleteAccount,
    describeUserAgent,
    getSessionUser,
    listSessions,
    parseStoredTime,
    passwordProblem,
    revokeOtherSessions,
    revokeSession,
    sessionHandle,
    verifyPassword
  } = account;

  test("first account requires matching confirmation when supplied", t => {
    const db = createDatabase();
    t.after(() => db.close());
    const input = { username: "tester", displayName: "Tester", password: PASSWORD };
    assert.equal(codeOf(() => createFirstUser(db, { ...input, confirmPassword: "wrong" })), "passwordMismatch");
    assert.equal(createFirstUser(db, { ...input, confirmPassword: PASSWORD }), 1);
  });

  test("reset changes the password, revokes all sessions and clears the username throttle", t => {
    const { database: db, userId } = setup();
    t.after(() => db.close());
    createSessionRecord(db, userId, {});
    createSessionRecord(db, userId, {});
    const login = { username: "tester", password: "incorrect", clientKey: "direct" };
    assert.throws(() => authenticate(db, login), AccountError);
    const throttle = db.prepare("SELECT 1 FROM login_throttle WHERE key = ?").pluck();
    const key = account.usernameThrottleKey(login.username);
    assert.equal(throttle.get(key), 1);
    db.prepare("UPDATE login_throttle SET locked_until = ? WHERE key = 'client:direct'").run(Date.now() + LOGIN_LOCKOUT_MS);
    assert.equal(throttle.get("client:direct"), 1);
    const newPassword = "replacement123";
    assert.deepEqual(account.resetUserPassword(db, { newPassword }), { username: "tester", revokedSessions: 2 });
    assert.equal(count(db, "sessions"), 0);
    assert.equal(throttle.get(key), undefined);
    assert.equal(throttle.get("client:direct"), undefined);
    assert.throws(() => authenticate(db, { ...login, password: PASSWORD }), AccountError);
    assert.equal(authenticate(db, { ...login, password: newPassword }).id, userId);
  });

  test("reset rejects invalid passwords and missing or ambiguous accounts", t => {
    const db = createDatabase();
    t.after(() => db.close());
    const reset = (username?: string) => account.resetUserPassword(db, { username, newPassword: PASSWORD });
    assert.throws(() => reset(), /No accounts/);
    setup(db);
    assert.equal(codeOf(() => account.resetUserPassword(db, { newPassword: "short" })), "passwordTooShort");
    assert.throws(() => reset("missing"), /not found/);
    db.exec("INSERT INTO users(username,display_name,password_hash) VALUES('other','Other','hash')");
    assert.throws(() => reset(), /--username/);
    assert.equal(reset(" other ").username, "other");
  });

  test("reset CLI accepts stdin, rejects positional passwords and requires an existing database", t => {
    const { spawnSync } = require("node:child_process") as typeof import("node:child_process");
    const { mkdtempSync, rmSync, existsSync } = require("node:fs") as typeof import("node:fs");
    const { tmpdir } = require("node:os") as typeof import("node:os");
    const root = mkdtempSync(path.join(tmpdir(), "reset-password-"));
    const file = path.join(root, "test.db");
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const password = "new secret 123";
    const reset = (...args: string[]) => spawnSync(process.execPath,
      ["--experimental-strip-types", path.join(__dirname, "../scripts/reset-password.ts"), ...args],
      { env: { ...process.env, DATABASE_PATH: file }, input: password + "\r\n", encoding: "utf8" });
    const missing = reset("--stdin");
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /unable to open|does not exist/i);
    assert.equal(existsSync(file), false);
    const db = new Database(file);
    t.after(() => db.close());
    runMigrations(db);
    setup(db);
    for (const args of [[password], ["--password", password], ["--unknown"]]) {
      const rejected = reset(...args);
      assert.equal(rejected.status, 1);
      assert.match(rejected.stderr, /--stdin/);
      assert.ok(!(rejected.stdout + rejected.stderr).includes(password));
    }
    const success = reset("--stdin");
    assert.equal(success.status, 0, success.stderr);
    assert.match(success.stdout, /Password reset for tester/);
    assert.ok(!(success.stdout + success.stderr).includes(password));
    assert.equal(authenticate(db, { username: "tester", password, clientKey: "direct" }).username, "tester");
  });

  const PASSWORD = "password123";
  const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);
  const MINUTE = 60 * 1000;

  function expect<T>(actual: T) {
    return { toBe: (expected: T) => assert.equal(actual, expected) };
  }

  function codeOf(action: () => unknown) {
    try {
      action();
    } catch (error) {
      if (error instanceof AccountError) return error.code;
      throw error;
    }
    return null;
  }

  function count(database: import("better-sqlite3").Database, table: string) {
    return (database.prepare(`SELECT COUNT(*) as count FROM ${table}`).get() as { count: number }).count;
  }

  function createDatabase() {
    const database = new Database(":memory:");
    database.pragma("foreign_keys = ON");
    runMigrations(database);
    return database;
  }

  function setup(database = createDatabase()) {
    const userId = createFirstUser(database, { username: "tester", displayName: "Test User", password: PASSWORD });
    return { database, userId };
  }

  function login(database: import("better-sqlite3").Database, password = PASSWORD, now = T0, username = "tester", clientKey = "c1") {
    return authenticate(database, { username, password, clientKey }, now);
  }

  describe("setup and login", () => {
    test("first-run setup creates a hashed user and only works once", () => {
      const { database, userId } = setup();
      const row = database.prepare("SELECT username, display_name as displayName, password_hash as hash FROM users WHERE id = ?").get(userId) as {
        username: string;
        displayName: string;
        hash: string;
      };
      expect(row.username).toBe("tester");
      expect(row.displayName).toBe("Test User");
      expect(row.hash.startsWith("scrypt:")).toBe(true);
      expect(row.hash.includes(PASSWORD)).toBe(false);
      expect(verifyPassword(PASSWORD, row.hash)).toBe(true);
      expect(codeOf(() => createFirstUser(database, { username: "second", displayName: "", password: PASSWORD }))).toBe("accountExists");
      expect(count(database, "users")).toBe(1);
    });

    test("setup applies the username and password rules", () => {
      const database = createDatabase();
      expect(codeOf(() => createFirstUser(database, { username: "ab", displayName: "", password: PASSWORD }))).toBe("usernameTooShort");
      expect(codeOf(() => createFirstUser(database, { username: "tester", displayName: "", password: "short" }))).toBe("passwordTooShort");
      expect(codeOf(() => createFirstUser(database, { username: "tester", displayName: "", password: "x".repeat(201) }))).toBe("passwordTooLong");
      expect(passwordProblem("12345678")).toBe(null);
      expect(count(database, "users")).toBe(0);
    });

    test("login accepts the right password and uses one generic error otherwise", () => {
      const { database, userId } = setup();
      expect(login(database).id).toBe(userId);
      expect(codeOf(() => login(database, "wrong-password"))).toBe("invalidCredentials");
      expect(codeOf(() => login(database, PASSWORD, T0, "nobody"))).toBe("invalidCredentials");
    });

    test("logout deletes only the current session", () => {
      const { database, userId } = setup();
      const first = createSessionRecord(database, userId, { now: T0 });
      const second = createSessionRecord(database, userId, { now: T0 });
      account.deleteSessionRecord(database, first.token);
      expect(getSessionUser(database, first.token, T0)).toBe(null);
      expect(getSessionUser(database, second.token, T0)?.id).toBe(userId);
    });
  });

  describe("sessions", () => {
    test("sessions resolve to a user until they expire", () => {
      const { database, userId } = setup();
      const { token, expiresAt } = createSessionRecord(database, userId, { now: T0, userAgent: "Mozilla/5.0" });
      expect(getSessionUser(database, token, T0 + MINUTE)?.username).toBe("tester");
      expect(getSessionUser(database, "unknown-token", T0)).toBe(null);
      expect(getSessionUser(database, token, expiresAt.getTime())).toBe(null);
      expect(getSessionUser(database, token, expiresAt.getTime() - 1)?.id).toBe(userId);
    });

    test("last_seen_at is refreshed at most once per touch interval", () => {
      const { database, userId } = setup();
      const { token } = createSessionRecord(database, userId, { now: T0 });
      const lastSeen = () => (database.prepare("SELECT last_seen_at as value FROM sessions WHERE id = ?").get(token) as { value: string }).value;

      getSessionUser(database, token, T0 + MINUTE);
      expect(lastSeen()).toBe(new Date(T0).toISOString());
      getSessionUser(database, token, T0 + SESSION_TOUCH_INTERVAL_MS);
      expect(lastSeen()).toBe(new Date(T0 + SESSION_TOUCH_INTERVAL_MS).toISOString());
    });

    test("old sessions without metadata still work and legacy timestamps parse as UTC", () => {
      const { database, userId } = setup();
      database
        .prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES ('legacy-token', ?, '2099-01-01T00:00:00.000Z')")
        .run(userId);
      expect(getSessionUser(database, "legacy-token", T0)?.id).toBe(userId);
      const [session] = listSessions(database, userId, "legacy-token", T0);
      expect(session.isCurrent).toBe(true);
      expect(session.userAgent).toBe(null);
      expect(parseStoredTime("2026-01-01 12:00:00")).toBe(T0);
      expect(parseStoredTime(null)).toBe(null);
    });

    test("expired sessions are hidden from the list and removed when a new one is created", () => {
      const { database, userId } = setup();
      createSessionRecord(database, userId, { now: T0 - 40 * 24 * 60 * MINUTE });
      expect(listSessions(database, userId, null, T0).length).toBe(0);
      createSessionRecord(database, userId, { now: T0 });
      expect(count(database, "sessions")).toBe(1);
    });

    test("the list marks this device, never exposes tokens, and revokes by handle", () => {
      const { database, userId } = setup();
      const current = createSessionRecord(database, userId, { now: T0, userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0 Safari/537.36" });
      const other = createSessionRecord(database, userId, { now: T0 + MINUTE, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1" });
      const sessions = listSessions(database, userId, current.token, T0 + 2 * MINUTE);

      expect(sessions.length).toBe(2);
      expect(sessions[0].isCurrent).toBe(true);
      expect(sessions[1].isCurrent).toBe(false);
      const serialized = JSON.stringify(sessions);
      expect(serialized.includes(current.token)).toBe(false);
      expect(serialized.includes(other.token)).toBe(false);
      expect(sessions[1].handle).toBe(sessionHandle(other.token));
      expect(sessions[1].handle === other.token).toBe(false);

      expect(codeOf(() => revokeSession(database, userId, sessions[0].handle, current.token))).toBe("sessionNotFound");
      expect(codeOf(() => revokeSession(database, userId, "0000000000000000", current.token))).toBe("sessionNotFound");
      revokeSession(database, userId, sessions[1].handle, current.token);
      expect(getSessionUser(database, other.token, T0)).toBe(null);
      expect(getSessionUser(database, current.token, T0)?.id).toBe(userId);
    });

    test("a handle cannot revoke another user's session", () => {
      const { database, userId } = setup();
      database.prepare("INSERT INTO users (username, display_name, password_hash) VALUES ('other', 'Other', 'x')").run();
      const stranger = createSessionRecord(database, 2, { now: T0 });
      expect(codeOf(() => revokeSession(database, userId, sessionHandle(stranger.token), null))).toBe("sessionNotFound");
      expect(getSessionUser(database, stranger.token, T0)?.id).toBe(2);
    });

    test("sign out other devices keeps only the current session", () => {
      const { database, userId } = setup();
      const current = createSessionRecord(database, userId, { now: T0 });
      createSessionRecord(database, userId, { now: T0 });
      createSessionRecord(database, userId, { now: T0 });
      expect(revokeOtherSessions(database, userId, current.token)).toBe(2);
      expect(count(database, "sessions")).toBe(1);
      expect(getSessionUser(database, current.token, T0)?.id).toBe(userId);
    });

    test("user agents are summarized without raw strings", () => {
      expect(JSON.stringify(describeUserAgent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36"))).toBe(
        JSON.stringify({ browser: "Chrome", os: "Linux" })
      );
      expect(JSON.stringify(describeUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17 Safari/604.1"))).toBe(
        JSON.stringify({ browser: "Safari", os: "iOS" })
      );
      expect(JSON.stringify(describeUserAgent(null))).toBe(JSON.stringify({ browser: null, os: null }));
    });
  });

  describe("password change", () => {
    test("requires the current password and keeps the old password on failure", () => {
      const { database, userId } = setup();
      const current = createSessionRecord(database, userId, { now: T0 });
      const input = { userId, currentToken: current.token, newPassword: "new-password-1", confirmPassword: "new-password-1", clientKey: "c1" };

      expect(codeOf(() => changePassword(database, { ...input, currentPassword: "nope" }, T0))).toBe("currentPasswordWrong");
      expect(login(database).id).toBe(userId);
    });

    test("validates the new password like setup does", () => {
      const { database, userId } = setup();
      const base = { userId, currentToken: null, currentPassword: PASSWORD, clientKey: "c1" };
      expect(codeOf(() => changePassword(database, { ...base, newPassword: "short", confirmPassword: "short" }, T0))).toBe("passwordTooShort");
      expect(codeOf(() => changePassword(database, { ...base, newPassword: "x".repeat(201), confirmPassword: "x".repeat(201) }, T0))).toBe(
        "passwordTooLong"
      );
      expect(codeOf(() => changePassword(database, { ...base, newPassword: "new-password-1", confirmPassword: "different-1" }, T0))).toBe(
        "passwordMismatch"
      );
      expect(login(database).id).toBe(userId);
    });

    test("changes the password and revokes every other session but keeps the current one", () => {
      const { database, userId } = setup();
      const current = createSessionRecord(database, userId, { now: T0 });
      const other = createSessionRecord(database, userId, { now: T0 });

      const revoked = changePassword(
        database,
        { userId, currentToken: current.token, currentPassword: PASSWORD, newPassword: "new-password-1", confirmPassword: "new-password-1", clientKey: "c1" },
        T0
      );

      expect(revoked).toBe(1);
      expect(getSessionUser(database, current.token, T0)?.id).toBe(userId);
      expect(getSessionUser(database, other.token, T0)).toBe(null);
      expect(codeOf(() => login(database, PASSWORD))).toBe("invalidCredentials");
      expect(login(database, "new-password-1").id).toBe(userId);
    });

    test("wrong current passwords count toward the lockout", () => {
      const { database, userId } = setup();
      const input = { userId, currentToken: null, currentPassword: "wrong", newPassword: "new-password-1", confirmPassword: "new-password-1", clientKey: "c1" };
      for (let attempt = 0; attempt < LOGIN_MAX_FAILURES; attempt += 1) {
        expect(codeOf(() => changePassword(database, input, T0))).toBe("currentPasswordWrong");
      }
      expect(codeOf(() => changePassword(database, { ...input, currentPassword: PASSWORD }, T0 + MINUTE))).toBe("tooManyAttempts");
    });
  });

  describe("failed login protection", () => {
    test("locks a username after repeated failures, even with the right password", () => {
      const { database } = setup();
      for (let attempt = 0; attempt < LOGIN_MAX_FAILURES; attempt += 1) {
        expect(codeOf(() => login(database, "wrong", T0 + attempt * 1000))).toBe("invalidCredentials");
      }
      expect(codeOf(() => login(database, PASSWORD, T0 + 10 * 1000))).toBe("tooManyAttempts");
      expect(codeOf(() => login(database, "wrong", T0 + 20 * 1000))).toBe("tooManyAttempts");
    });

    test("reports a retry delay and unlocks after the lockout", () => {
      const { database } = setup();
      for (let attempt = 0; attempt < LOGIN_MAX_FAILURES; attempt += 1) codeOf(() => login(database, "wrong", T0));

      try {
        login(database, PASSWORD, T0 + MINUTE);
        assert.fail("expected lockout");
      } catch (error) {
        assert.ok(error instanceof AccountError);
        expect(error.code).toBe("tooManyAttempts");
        expect(error.retryAfterSeconds).toBe(Math.ceil((LOGIN_LOCKOUT_MS - MINUTE) / 1000));
      }

      expect(login(database, PASSWORD, T0 + LOGIN_LOCKOUT_MS + 1000).username).toBe("tester");
    });

    test("a successful login clears earlier failures", () => {
      const { database } = setup();
      for (let round = 0; round < 3; round += 1) {
        for (let attempt = 0; attempt < LOGIN_MAX_FAILURES - 1; attempt += 1) codeOf(() => login(database, "wrong", T0));
        expect(login(database).username).toBe("tester");
      }
      expect(count(database, "login_throttle")).toBe(0);
    });

    test("failures older than the window do not add up", () => {
      const { database } = setup();
      for (let attempt = 0; attempt < LOGIN_MAX_FAILURES - 1; attempt += 1) codeOf(() => login(database, "wrong", T0));
      codeOf(() => login(database, "wrong", T0 + 20 * MINUTE));
      expect(login(database, PASSWORD, T0 + 20 * MINUTE + 1000).username).toBe("tester");
    });

    test("unknown usernames lock the same way, so the response does not reveal whether a user exists", () => {
      const { database } = setup();
      for (let attempt = 0; attempt < LOGIN_MAX_FAILURES; attempt += 1) {
        expect(codeOf(() => login(database, "wrong", T0, "ghost"))).toBe("invalidCredentials");
      }
      expect(codeOf(() => login(database, "wrong", T0, "ghost"))).toBe("tooManyAttempts");
      expect(codeOf(() => login(database, "wrong", T0, "GHOST"))).toBe("tooManyAttempts");
    });

    test("a per-client cap stops guessing across many usernames", () => {
      const { database } = setup();
      for (let attempt = 0; attempt < CLIENT_MAX_FAILURES; attempt += 1) {
        expect(codeOf(() => login(database, "wrong", T0, `guess-${attempt}`, "attacker"))).toBe("invalidCredentials");
      }
      expect(codeOf(() => login(database, PASSWORD, T0, "tester", "attacker"))).toBe("tooManyAttempts");
      expect(login(database, PASSWORD, T0, "tester", "someone-else").username).toBe("tester");
    });

    test("stale throttle rows are purged", () => {
      const { database } = setup();
      codeOf(() => login(database, "wrong", T0, "ghost"));
      expect(count(database, "login_throttle")).toBe(2);
      login(database, PASSWORD, T0 + 30 * MINUTE);
      expect(count(database, "login_throttle")).toBe(0);
    });
  });

  describe("account deletion", () => {
    function seedHousehold(database: import("better-sqlite3").Database, userId: number) {
      database.exec(`
        INSERT INTO categories (name, category_key) VALUES ('Food', 'food');
        INSERT INTO storage_locations (name) VALUES ('Pantry');
        INSERT INTO item_types (category_id, name, image_path) VALUES (1, 'Milk', '/uploads/11111111-1111-1111-1111-111111111111.webp');
        INSERT INTO product_variants (item_type_id, commercial_name, image_path) VALUES (1, 'Whole milk', '/uploads/22222222-2222-2222-2222-222222222222.webp');
        INSERT INTO inventory_batches (product_variant_id, location_id, quantity) VALUES (1, 1, 3);
        INSERT INTO shopping_list_items (item_type_id, source) VALUES (1, 'manual');
      `);
      database
        .prepare(
          `INSERT INTO inventory_movements (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, user_id)
           VALUES (1, 1, 'purchase', 3, 0, 3, ?)`
        )
        .run(userId);
    }

    test("requires the typed confirmation and the current password", () => {
      const { database, userId } = setup();
      seedHousehold(database, userId);

      expect(codeOf(() => deleteAccount(database, { userId, password: PASSWORD, confirmation: "wrong", clientKey: "c1" }, T0))).toBe(
        "confirmationMismatch"
      );
      expect(codeOf(() => deleteAccount(database, { userId, password: "wrong", confirmation: "tester", clientKey: "c1" }, T0))).toBe(
        "currentPasswordWrong"
      );
      expect(count(database, "users")).toBe(1);
      expect(count(database, "inventory_movements")).toBe(1);
    });

    test("erases users, sessions, inventory, history, shopping list, and returns the image paths", () => {
      const { database, userId } = setup();
      seedHousehold(database, userId);
      createSessionRecord(database, userId, { now: T0 });
      codeOf(() => login(database, "wrong", T0));

      const { imagePaths } = deleteAccount(database, { userId, password: PASSWORD, confirmation: " tester ", clientKey: "c1" }, T0);

      expect(imagePaths.sort().join(",")).toBe(
        "/uploads/11111111-1111-1111-1111-111111111111.webp,/uploads/22222222-2222-2222-2222-222222222222.webp"
      );
      for (const table of [
        "users",
        "sessions",
        "login_throttle",
        "categories",
        "storage_locations",
        "item_types",
        "product_variants",
        "inventory_batches",
        "inventory_movements",
        "shopping_list_items"
      ]) {
        expect(`${table}:${count(database, table)}`).toBe(`${table}:0`);
      }
      expect((database.pragma("foreign_key_check") as unknown[]).length).toBe(0);
    });

    test("returns to first-run setup: a new account can be created and ids restart", () => {
      const { database, userId } = setup();
      seedHousehold(database, userId);
      deleteAccount(database, { userId, password: PASSWORD, confirmation: "tester", clientKey: "c1" }, T0);

      const newUserId = createFirstUser(database, { username: "fresh", displayName: "", password: "another-pass" });
      expect(newUserId).toBe(1);
      expect(login(database, "another-pass", T0, "fresh").id).toBe(1);
    });

    test("is all-or-nothing: a failing delete leaves the data in place", () => {
      const { database, userId } = setup();
      seedHousehold(database, userId);
      database.exec("CREATE TRIGGER block_delete BEFORE DELETE ON shopping_list_items BEGIN SELECT RAISE(ABORT, 'blocked'); END;");

      assert.throws(() => deleteAccount(database, { userId, password: PASSWORD, confirmation: "tester", clientKey: "c1" }, T0));
      expect(count(database, "users")).toBe(1);
      expect(count(database, "item_types")).toBe(1);
      expect(count(database, "inventory_movements")).toBe(1);
    });
  });

  describe("protected routes", () => {
    test("health exposes only a non-cacheable boolean and probes no household tables", () => {
      const source = readFileSync(path.join(root, "app/api/health/route.ts"), "utf8");
      assert.match(source, /db\.prepare\("SELECT 1"\)\.get\(\)/);
      assert.doesNotMatch(source.slice(source.indexOf("export function GET")), /\b(?:FROM|JOIN|users|sessions|item_types|batches|version|message)\b/i);
      assert.match(source, /const headers = \{ "Cache-Control": "no-store" \}/);
      for (const [ok, status] of [[true, 200], [false, 503]]) {
        assert.ok(source.includes(`return Response.json({ ok: ${ok} }, { status: ${status}, headers })`));
      }
    });

    test("upload requests reject anonymous users before reading a file", () => {
      const source = readFileSync(path.join(root, "app/uploads/[name]/route.ts"), "utf8");
      assert.match(source, /const user = await getCurrentUser\(\);\s*if \(!user\) return new Response\(null, \{ status: 401, headers: \{ "Cache-Control": "no-store" \}/);
      assert.ok(source.indexOf("status: 401") < source.indexOf("readUploadedImage(name)"));
    });

    test("action redirects use fixed error codes", () => {
      const source = readFileSync(path.join(root, "lib/actions.ts"), "utf8");
      assert.doesNotMatch(source, /encodeURIComponent\((?:message|error\.message|result\.error)\)/);
      assert.doesNotMatch(source, /(?:set\("error", |name: "(?:error|variantError|batchError)", value: )(?!actionErrorCode\()/);
      assert.doesNotMatch(source, /[?&]error=\$\{(?!actionErrorCode\(|error\.code\}|code\})/);
    });

    const root = path.join(__dirname, "..");

    function files(directory: string, name: string): string[] {
      return readdirSync(directory).flatMap((entry) => {
        const full = path.join(directory, entry);
        if (statSync(full).isDirectory()) return files(full, name);
        return entry === name ? [full] : [];
      });
    }

    test("every page except login, setup, and the root redirect requires a signed-in user", () => {
      const open = new Set(["app/page.tsx", "app/login/page.tsx", "app/setup/page.tsx"]);
      const pages = files(path.join(root, "app"), "page.tsx");
      assert.ok(pages.length > 5);
      for (const page of pages) {
        const relative = path.relative(root, page).split(path.sep).join("/");
        if (open.has(relative)) continue;
        assert.ok(readFileSync(page, "utf8").includes("requireUser("), `${relative} must call requireUser()`);
      }
    });

    test("item metadata authenticates before looking up the item name", () => {
      const source = readFileSync(path.join(root, "app/inventory/[id]/page.tsx"), "utf8");
      const metadata = source.split("export async function generateMetadata")[1].split("\n}")[0];
      const guard = metadata.indexOf("await requireUser()");
      assert.ok(guard >= 0 && guard < metadata.indexOf("getInventoryItemDetail("));
    });

    test("every API route requires a signed-in user and has no side effects", () => {
      const routes = files(path.join(root, "app", "api"), "route.ts");
      assert.ok(routes.length > 0);
      for (const route of routes) {
        const source = readFileSync(route, "utf8");
        if (route === path.join(root, "app/api/health/route.ts")) continue;
        assert.ok(/requireUser\(/.test(source), `${route} must be authenticated`);
        assert.ok(!/export (async )?function (POST|PUT|PATCH|DELETE)/.test(source), `${route} must be read-only`);
      }
    });

    test("public locale changes only the locale cookie and returns to setup or login", () => {
      const source = readFileSync(path.join(root, "lib", "actions.ts"), "utf8");
      const body = (name: string) => {
        const start = source.indexOf(`async function ${name}(`);
        assert.ok(start >= 0);
        return source.slice(start, source.indexOf("\n}", start));
      };
      const action = body("setPublicLocaleAction");
      const cookie = body("setLocaleCookie");
      assert.doesNotMatch(action + cookie, /\bdb\b|requireUser|getCurrentUser|createSession|updatePreferences/);
      assert.match(action, /await setLocaleCookie\(formData\)/);
      assert.match(action, /const safeReturnTo = formData\.get\("returnTo"\) === "\/setup" \? "\/setup" : "\/login"/);
      assert.deepEqual(action.match(/redirect\(.*\)/g), ["redirect(safeReturnTo)"]);
      assert.match(cookie, /if \(isLocale\(locale\)\)/);
      assert.deepEqual((cookie + action).match(/\.set\(.*$/gm), [".set(localeCookieName, locale, {"]);
      assert.match(cookie, /secure: secureCookies\(\)/);
    });

    test("every server action except setup, login, logout and public locale requires a signed-in user", () => {
      const source = readFileSync(path.join(root, "lib", "actions.ts"), "utf8");
      const open = new Set(["setupAction", "loginAction", "logoutAction", "setPublicLocaleAction"]);
      const actions = source.split("export async function ").slice(1);
      assert.ok(actions.length > 20);
      for (const action of actions) {
        const name = action.slice(0, action.indexOf("("));
        if (open.has(name)) continue;
        assert.ok(action.includes("requireUser()"), `${name} must call requireUser()`);
      }
    });
  });
}
