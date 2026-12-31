import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import type Database from "better-sqlite3";

// Account and session domain logic (FR-01). Everything here takes a Database and an explicit clock so it can
// be tested against a temporary database. Cookie handling lives in lib/auth.ts and form handling in
// lib/actions.ts. This module must stay free of Next.js and other lib/ imports so tests can load it directly.

export const SESSION_DAYS = 30;
// `sessions.last_seen_at` is refreshed at most this often so rendering a page rarely writes to the database.
export const SESSION_TOUCH_INTERVAL_MS = 5 * 60 * 1000;

export const MIN_USERNAME_LENGTH = 3;
export const MIN_PASSWORD_LENGTH = 8;
// scrypt cost grows with input size, so very long passwords are refused rather than hashed.
export const MAX_PASSWORD_LENGTH = 200;

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
// Per-client cap so that guessing many different usernames still gets stopped.
export const CLIENT_MAX_FAILURES = 20;

export type AccountErrorCode =
  | "usernameTooShort"
  | "passwordTooShort"
  | "passwordTooLong"
  | "passwordMismatch"
  | "invalidCredentials"
  | "currentPasswordWrong"
  | "tooManyAttempts"
  | "confirmationMismatch"
  | "sessionNotFound"
  | "accountExists";

/** Error with a stable code. The UI maps the code to localized copy; the message is for logs only. */
export class AccountError extends Error {
  code: AccountErrorCode;
  retryAfterSeconds?: number;

  constructor(code: AccountErrorCode, retryAfterSeconds?: number) {
    super(code);
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function isAccountErrorCode(value: unknown): value is AccountErrorCode {
  return (
    typeof value === "string" &&
    [
      "usernameTooShort",
      "passwordTooShort",
      "passwordTooLong",
      "passwordMismatch",
      "invalidCredentials",
      "currentPasswordWrong",
      "tooManyAttempts",
      "confirmationMismatch",
      "sessionNotFound",
      "accountExists"
    ].includes(value)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Passwords

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string) {
  const [scheme, salt, hash] = storedHash.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === candidate.length && timingSafeEqual(expected, candidate);
}

let dummyHash: string | undefined;

// Unknown usernames are verified against this hash so a failed login costs about the same either way.
function verifyAgainstDummy(password: string) {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  verifyPassword(password, dummyHash);
}

/** The password rules shared by first-run setup and password change. Returns an error code or null. */
export function passwordProblem(password: string): AccountErrorCode | null {
  if (password.length < MIN_PASSWORD_LENGTH) return "passwordTooShort";
  if (password.length > MAX_PASSWORD_LENGTH) return "passwordTooLong";
  return null;
}

// ---------------------------------------------------------------------------------------------------------
// Time helpers

function toIso(now: number) {
  return new Date(now).toISOString();
}

/** Parses stored timestamps: ISO strings written by this module and `CURRENT_TIMESTAMP` values (UTC, no zone). */
export function parseStoredTime(value: string | null | undefined) {
  if (!value) return null;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(" ", "T")}Z` : value;
  const time = Date.parse(normalized);
  return Number.isNaN(time) ? null : time;
}

// ---------------------------------------------------------------------------------------------------------
// Users

export type SessionUser = {
  id: number;
  username: string;
  displayName: string;
};

export function countUsers(database: Database.Database) {
  return (database.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number }).count;
}

export function resetUserPassword(database: Database.Database, input: { username?: string; newPassword: string }) {
  const problem = passwordProblem(input.newPassword);
  if (problem) throw new AccountError(problem);
  const username = input.username?.trim();
  const hash = hashPassword(input.newPassword);
  return database.transaction(() => {
    if (!username && countUsers(database) > 1) throw new Error("Multiple accounts found. Specify --username.");
    const user = (username
      ? database.prepare("SELECT id, username FROM users WHERE username = ?").get(username)
      : database.prepare("SELECT id, username FROM users").get()) as { id: number; username: string } | undefined;
    if (!user) throw new Error(username ? "Username not found." : "No accounts found. Complete setup first.");
    database.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, user.id);
    const revokedSessions = database.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id).changes;
    clearThrottle(database, [usernameThrottleKey(user.username), "client:direct"]);
    return { username: user.username, revokedSessions };
  }).immediate();
}

/** First-run setup. Only works while no user exists, and re-checks that inside the transaction. */
export function createFirstUser(
  database: Database.Database,
  input: { username: string; displayName: string; password: string; confirmPassword?: string }
) {
  const username = input.username.trim();
  if (username.length < MIN_USERNAME_LENGTH) throw new AccountError("usernameTooShort");
  const problem = passwordProblem(input.password);
  if (problem) throw new AccountError(problem);

  if (input.confirmPassword !== undefined && input.password !== input.confirmPassword) {
    throw new AccountError("passwordMismatch");
  }
  const passwordHash = hashPassword(input.password);
  return database.transaction(() => {
    if (countUsers(database) > 0) throw new AccountError("accountExists");
    const result = database
      .prepare("INSERT INTO users (username, display_name, password_hash) VALUES (?, ?, ?)")
      .run(username, input.displayName.trim() || username, passwordHash);
    return Number(result.lastInsertRowid);
  })();
}

// ---------------------------------------------------------------------------------------------------------
// Failed login protection

type ThrottleRow = { failures: number; windowStartedAt: number; lockedUntil: number | null };

function readThrottle(database: Database.Database, key: string) {
  return database
    .prepare("SELECT failures, window_started_at as windowStartedAt, locked_until as lockedUntil FROM login_throttle WHERE key = ?")
    .get(key) as ThrottleRow | undefined;
}

function lockedUntil(database: Database.Database, key: string, now: number) {
  const row = readThrottle(database, key);
  return row?.lockedUntil && row.lockedUntil > now ? row.lockedUntil : null;
}

function recordFailure(database: Database.Database, key: string, maxFailures: number, now: number) {
  const row = readThrottle(database, key);
  const windowIsOpen = row !== undefined && now - row.windowStartedAt < LOGIN_WINDOW_MS && !(row.lockedUntil && row.lockedUntil <= now);
  const failures = row && windowIsOpen ? row.failures + 1 : 1;
  const windowStartedAt = row && windowIsOpen ? row.windowStartedAt : now;
  const locked = failures >= maxFailures ? now + LOGIN_LOCKOUT_MS : null;

  database
    .prepare(
      `INSERT INTO login_throttle (key, failures, window_started_at, locked_until) VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET failures = excluded.failures,
         window_started_at = excluded.window_started_at, locked_until = excluded.locked_until`
    )
    .run(key, failures, windowStartedAt, locked);
}

function clearThrottle(database: Database.Database, keys: string[]) {
  const remove = database.prepare("DELETE FROM login_throttle WHERE key = ?");
  for (const key of keys) remove.run(key);
}

function purgeStaleThrottles(database: Database.Database, now: number) {
  database
    .prepare("DELETE FROM login_throttle WHERE (locked_until IS NULL OR locked_until <= ?) AND window_started_at <= ?")
    .run(now, now - LOGIN_WINDOW_MS);
}

/** Throttle key for a username. Case-insensitive and length-capped, and used whether or not the user exists. */
export function usernameThrottleKey(username: string) {
  return `user:${username.trim().toLowerCase().slice(0, 64)}`;
}

function assertNotLocked(database: Database.Database, keys: string[], now: number) {
  let until: number | null = null;
  for (const key of keys) {
    const value = lockedUntil(database, key, now);
    if (value && (!until || value > until)) until = value;
  }
  if (until) throw new AccountError("tooManyAttempts", Math.max(1, Math.ceil((until - now) / 1000)));
}

/**
 * Checks a username and password. Failures are counted per username and per client; a locked key is refused
 * without checking the password. The error is identical for unknown users and wrong passwords.
 * `clientKey` identifies the caller (see lib/auth.ts); pass a shared constant when it is unknown.
 */
export function authenticate(
  database: Database.Database,
  input: { username: string; password: string; clientKey: string },
  now: number = Date.now()
): SessionUser {
  const userKey = usernameThrottleKey(input.username);
  const clientKey = `client:${input.clientKey}`;
  purgeStaleThrottles(database, now);
  assertNotLocked(database, [userKey, clientKey], now);

  const row = database
    .prepare("SELECT id, username, display_name as displayName, password_hash as passwordHash FROM users WHERE username = ?")
    .get(input.username.trim()) as (SessionUser & { passwordHash: string }) | undefined;

  const valid = row ? verifyPassword(input.password, row.passwordHash) : (verifyAgainstDummy(input.password), false);
  if (!row || !valid) {
    database.transaction(() => {
      recordFailure(database, userKey, LOGIN_MAX_FAILURES, now);
      recordFailure(database, clientKey, CLIENT_MAX_FAILURES, now);
    })();
    throw new AccountError("invalidCredentials");
  }

  clearThrottle(database, [userKey, clientKey]);
  return { id: row.id, username: row.username, displayName: row.displayName };
}

/**
 * Re-checks the signed-in user's password for sensitive actions (password change, account deletion). It shares
 * the username throttle, so a stolen session cannot be used to guess the password.
 */
export function confirmPassword(
  database: Database.Database,
  input: { userId: number; password: string; clientKey: string },
  now: number = Date.now()
) {
  const row = database
    .prepare("SELECT username, password_hash as passwordHash FROM users WHERE id = ?")
    .get(input.userId) as { username: string; passwordHash: string } | undefined;
  if (!row) throw new AccountError("currentPasswordWrong");

  const userKey = usernameThrottleKey(row.username);
  const clientKey = `client:${input.clientKey}`;
  assertNotLocked(database, [userKey, clientKey], now);

  if (!verifyPassword(input.password, row.passwordHash)) {
    database.transaction(() => {
      recordFailure(database, userKey, LOGIN_MAX_FAILURES, now);
      recordFailure(database, clientKey, CLIENT_MAX_FAILURES, now);
    })();
    throw new AccountError("currentPasswordWrong");
  }

  clearThrottle(database, [userKey]);
  return row.username;
}

// ---------------------------------------------------------------------------------------------------------
// Sessions
//
// The session id is the bearer token stored in the cookie. It is never shown or put in a URL or form field:
// the UI identifies a session by `sessionHandle`, a one-way hash prefix that cannot be turned back into the token.

export function sessionHandle(token: string) {
  return createHash("sha256").update(`homestock-session-handle:${token}`).digest("hex").slice(0, 16);
}

export function createSessionRecord(
  database: Database.Database,
  userId: number,
  options: { userAgent?: string | null; now?: number } = {}
) {
  const now = options.now ?? Date.now();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(now + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const userAgent = options.userAgent ? options.userAgent.slice(0, 300) : null;

  database.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(toIso(now));
  database
    .prepare("INSERT INTO sessions (id, user_id, expires_at, created_at, user_agent, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(token, userId, expiresAt.toISOString(), toIso(now), userAgent, toIso(now));

  return { token, expiresAt };
}

/** Resolves a session cookie to its user, refreshing `last_seen_at` when it is older than the touch interval. */
export function getSessionUser(database: Database.Database, token: string, now: number = Date.now()) {
  const row = database
    .prepare(
      `SELECT u.id, u.username, u.display_name as displayName, s.last_seen_at as lastSeenAt
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`
    )
    .get(token, toIso(now)) as (SessionUser & { lastSeenAt: string | null }) | undefined;
  if (!row) return null;

  const lastSeen = parseStoredTime(row.lastSeenAt);
  if (lastSeen === null || now - lastSeen >= SESSION_TOUCH_INTERVAL_MS) {
    database.prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?").run(toIso(now), token);
  }

  return { id: row.id, username: row.username, displayName: row.displayName } satisfies SessionUser;
}

export function deleteSessionRecord(database: Database.Database, token: string) {
  database.prepare("DELETE FROM sessions WHERE id = ?").run(token);
}

export type SessionSummary = {
  handle: string;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  isCurrent: boolean;
};

/** Active sessions of a user, current device first and then most recently used. Never includes the token. */
export function listSessions(database: Database.Database, userId: number, currentToken: string | null, now: number = Date.now()) {
  const rows = database
    .prepare(
      `SELECT id, user_agent as userAgent, created_at as createdAt, last_seen_at as lastSeenAt
       FROM sessions WHERE user_id = ? AND expires_at > ?`
    )
    .all(userId, toIso(now)) as Array<{ id: string; userAgent: string | null; createdAt: string; lastSeenAt: string | null }>;

  return rows
    .map((row) => {
      const createdAt = parseStoredTime(row.createdAt) ?? now;
      return {
        handle: sessionHandle(row.id),
        userAgent: row.userAgent,
        createdAt: toIso(createdAt),
        lastSeenAt: toIso(parseStoredTime(row.lastSeenAt) ?? createdAt),
        isCurrent: row.id === currentToken
      } satisfies SessionSummary;
    })
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.lastSeenAt.localeCompare(a.lastSeenAt));
}

/** Revokes one of the user's other sessions by handle. The current session is ended with sign out instead. */
export function revokeSession(database: Database.Database, userId: number, handle: string, currentToken: string | null) {
  const rows = database.prepare("SELECT id FROM sessions WHERE user_id = ?").all(userId) as Array<{ id: string }>;
  const target = rows.find((row) => sessionHandle(row.id) === handle);
  if (!target || target.id === currentToken) throw new AccountError("sessionNotFound");
  database.prepare("DELETE FROM sessions WHERE id = ?").run(target.id);
}

/** Signs out every device except the current one. Returns how many sessions were revoked. */
export function revokeOtherSessions(database: Database.Database, userId: number, currentToken: string | null) {
  const result = database.prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?").run(userId, currentToken ?? "");
  return result.changes;
}

// ---------------------------------------------------------------------------------------------------------
// Password change

export function changePassword(
  database: Database.Database,
  input: {
    userId: number;
    currentToken: string | null;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
    clientKey: string;
  },
  now: number = Date.now()
) {
  const problem = passwordProblem(input.newPassword);
  if (problem) throw new AccountError(problem);
  if (input.newPassword !== input.confirmPassword) throw new AccountError("passwordMismatch");

  confirmPassword(database, { userId: input.userId, password: input.currentPassword, clientKey: input.clientKey }, now);

  const passwordHash = hashPassword(input.newPassword);
  return database.transaction(() => {
    database.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, input.userId);
    return revokeOtherSessions(database, input.userId, input.currentToken);
  })();
}

// ---------------------------------------------------------------------------------------------------------
// Account deletion

/**
 * Erases every row in every application table, so HomeStock returns to first-run setup. HomeStock has a
 * single household, so deleting the account means deleting the household data too. Runs in one transaction.
 * The schema version is untouched. Returns the uploaded image paths that were referenced, so the caller
 * can delete the files once the transaction has committed.
 */
export function eraseAllData(database: Database.Database) {
  return database.transaction(() => {
    const imagePaths = new Set<string>();
    for (const table of ["item_types", "product_variants"]) {
      const rows = database.prepare(`SELECT image_path as imagePath FROM ${table} WHERE image_path IS NOT NULL`).all() as Array<{
        imagePath: string;
      }>;
      for (const row of rows) imagePaths.add(row.imagePath);
    }

    // Foreign keys are checked at commit, so tables can be emptied in any order.
    database.pragma("defer_foreign_keys = ON");
    const tables = database
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as Array<{ name: string }>;
    for (const table of tables) database.exec(`DELETE FROM "${table.name.replaceAll('"', '""')}"`);
    if (database.prepare("SELECT 1 FROM sqlite_master WHERE name = 'sqlite_sequence'").get()) {
      database.exec("DELETE FROM sqlite_sequence");
    }

    return { imagePaths: [...imagePaths] };
  })();
}

/**
 * Deletes the account and all household data. Requires the current password and the username typed as a
 * confirmation. Callers must delete the returned image files after this returns, then clear the cookie.
 */
export function deleteAccount(
  database: Database.Database,
  input: { userId: number; password: string; confirmation: string; clientKey: string },
  now: number = Date.now()
) {
  const user = database.prepare("SELECT username FROM users WHERE id = ?").get(input.userId) as { username: string } | undefined;
  if (!user) throw new AccountError("currentPasswordWrong");
  if (input.confirmation.trim() !== user.username) throw new AccountError("confirmationMismatch");

  confirmPassword(database, { userId: input.userId, password: input.password, clientKey: input.clientKey }, now);
  return eraseAllData(database);
}

// ---------------------------------------------------------------------------------------------------------
// Device labels

/** Small User-Agent summary for the sessions list. Returns null parts when nothing is recognized. */
export function describeUserAgent(userAgent: string | null | undefined) {
  if (!userAgent) return { browser: null, os: null };

  const browser =
    /Edg(?:e|A|iOS)?\//.test(userAgent) ? "Edge" :
    /OPR\/|Opera/.test(userAgent) ? "Opera" :
    /Firefox\/|FxiOS\//.test(userAgent) ? "Firefox" :
    /SamsungBrowser\//.test(userAgent) ? "Samsung Internet" :
    /Chrome\/|CriOS\//.test(userAgent) ? "Chrome" :
    /Safari\//.test(userAgent) ? "Safari" :
    null;

  const os =
    /Android/.test(userAgent) ? "Android" :
    /iPhone|iPad|iPod/.test(userAgent) ? "iOS" :
    /Windows/.test(userAgent) ? "Windows" :
    /Mac OS X|Macintosh/.test(userAgent) ? "macOS" :
    /CrOS/.test(userAgent) ? "ChromeOS" :
    /Linux|X11/.test(userAgent) ? "Linux" :
    null;

  return { browser, os };
}
