# Security Notes

Read this when touching authentication, sessions, server actions, exports, uploads, redirects, or deployment behind a reverse proxy. Vulnerability reporting and self-hosting precautions for users live in `SECURITY.md`.

## Where Things Live

- `lib/account.ts`: password hashing, setup, login throttling, sessions, password change, account deletion. Pure functions that take a `Database` and a clock, tested by `tests/account.test.ts`.
- `lib/auth.ts`: the request-bound part (cookie, `User-Agent`, client key, `requireUser`).
- `lib/actions.ts`: form handlers. The account block at the end holds the WP8 actions.
- `lib/csv.ts`: the only way to build CSV exports.
- `lib/uploads.ts`: `processImage()` re-encodes uploads and drops all metadata.

## Authentication Rules

- Passwords: `scrypt` with a per-password salt. Minimum 8 and maximum 200 characters, the same rule for setup and password change (`passwordProblem`).
- Sessions: a random 256-bit token in an `httpOnly`, `sameSite=lax` cookie, `secure` in production, valid for 30 days. The token is the primary key of `sessions` (stored as-is; hashing it at rest would invalidate sessions on upgrade and is a possible later hardening).
- Never render, log, or put a session token in a URL or form field. The sessions list identifies a session by `sessionHandle(token)`, a one-way hash prefix.
- `sessions.last_seen_at` is refreshed at most every 5 minutes.
- Changing the password revokes every other session and keeps the current one.
- The local `bun run reset-password` command revokes all sessions for the selected account and clears both its username throttle and the shared `client:direct` throttle used on default deployments. Use `--username <name>` when multiple users exist. Supply the password at the hidden prompt or via `--stdin`.
- Failed logins are counted in `login_throttle` per username (case-insensitive, whether or not the user exists) and per client. 5 failures for a username lock it for 15 minutes; 20 failures from one client lock that client. A success clears the counters. While locked, the password is not checked at all. Errors are generic: one message for wrong user or wrong password, and unknown users are verified against a dummy hash so timing is similar.
- Sensitive actions (change password, delete account) re-check the current password through the same throttle, so a stolen session cannot be used to guess the password.
- Server-side messages travel as stable codes (`?error=invalidCredentials`) and the page maps known codes to localized copy; unknown values are ignored.

### Client identification

A server action cannot see the TCP address, and `X-Forwarded-For` can be forged by anyone who reaches the app directly. By default every caller shares one bucket (`direct`), which still caps total guessing but means an attacker can lock the household out for 15 minutes. Set `HOMESTOCK_TRUST_PROXY=1` only when a reverse proxy that appends the real client address is the only way to reach the app; the last `X-Forwarded-For` entry (or `X-Real-IP`) is then used per client.

## Account Deletion

HomeStock has one household, so deleting the account erases all application data (every table, sequences reset, uploaded images) in one transaction and then returns to first-run setup. Default groups and storage spots are seeded again. Upload files are deleted after the transaction commits. The delete form requires the typed username and the current password.

The full ZIP backup download lives in Settings → Backups and data, and account deletion offers exports before erasing the household.

## CSV Exports

Build every export with `toCsv` from `lib/csv.ts`.

- Text is always quoted; embedded quotes are doubled.
- Text starting with `=`, `+`, `-`, `@`, tab, or carriage return is prefixed with `'` so spreadsheets do not run it as a formula.
- Finite numbers are exempt and written bare: a negative quantity is a number, not a formula. A numeric-looking string such as `"-3"` is still treated as text. Pass real numbers, not formatted strings, for numeric columns.

## Review Findings

Reviewed during WP8 (v1.0 single-user scope).

Fixed:

- Login and setup errors came from a free-text `?error=` query parameter, so a crafted link could show arbitrary text on the login page. They now use fixed codes. The new account page does the same.
- Remaining inventory, item detail, shopping list, and settings redirects still used free-text `?error=<message>` query parameters. They now use fixed error codes from `lib/action-errors.ts`.
- Uploaded photos were served as unauthenticated static files from `public/uploads`. They now live in `data/uploads` (configurable via `UPLOADS_DIR`) and are delivered by an authenticated `/uploads/[name]` route handler that returns `401` when signed out, validates the UUID `.webp` filename, and opens the file with `O_NOFOLLOW`.
- Session expiry compared an ISO string with SQLite's `CURRENT_TIMESTAMP` format, which let a session live to the end of its expiry day. It now compares ISO values.
- Expired sessions are deleted whenever a session is created.
- CSV export had no formula protection.
- No clickjacking or sniffing headers. `next.config.ts` now sends `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: same-origin`.
- Unused `SESSION_SECRET` removed from `.env.example` (sessions are random tokens and need no signing secret).

Checked and fine:

- Server actions: Next.js 16 compares the `Origin` header with `Host` (or `X-Forwarded-Host`) and rejects mismatches, which is the CSRF defense for form posts. Cookies are `sameSite=lax`. Every action except setup, login, logout, and public locale selection calls `requireUser()`; `tests/account.test.ts` scans for this.
- No GET handler changes data. Route handlers are the read-only, authenticated `/api/backup`, `/api/export/*`, and `/uploads/[name]` (returns `401` when signed out, validates the UUID `.webp` filename, and opens the file with `O_NOFOLLOW`), plus the intentionally public minimal `GET /api/health` (checks SQLite with `SELECT 1` and returns `{ ok }` with `Cache-Control: no-store` and no household data). Rendering a page only touches `sessions.last_seen_at`.
- Cookies: session cookie is `httpOnly`, `sameSite=lax`, `secure` in production, `path=/`.
- XSS: React escapes all user data. The only `dangerouslySetInnerHTML` is the constant theme bootstrap script in `app/layout.tsx`.
- Open redirects: every `redirect()` target is a fixed path, or an allowlisted `returnTo` (`settingsReturnPath`), or a path built from a numeric id. No user-supplied URL is followed.
- Image uploads are decoded and re-encoded by `sharp` to WebP, so non-images fail and EXIF/GPS are dropped (`tests/uploads.test.ts`).

Documented, not fixed:

- Behind a reverse proxy that changes the `Host` header, server actions fail the Origin check. Set the public host in `next.config.ts`:
  `experimental: { serverActions: { allowedOrigins: ["homestock.example.com"] } }` (and forward `X-Forwarded-Host`). Always terminate HTTPS at the proxy; the session cookie is `secure` in production and will not be sent over plain HTTP.
- No Content-Security-Policy yet. The inline theme script and Next.js inline scripts need a nonce-based policy.
- Session tokens are stored unhashed in SQLite. Anyone who can read the database file already has all data.
- First-run setup is open to whoever reaches `/setup` first. Create the account before exposing the instance.
- No multi-user roles; a deleted account erases the whole household by design (single-user scope).
