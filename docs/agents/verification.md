# Verification Agent Guide

Read this before browser checks or when touching UI workflows, auth, uploads, stock logic, or shopping list behavior.

## Default Commands

- Run `bun run test` for the current automated stock-calculation coverage.
- Run `bun run typecheck` for standalone TypeScript checks.
- Run `bun run build` for the production application/type integration check.
- Use focused manual browser checks for UI workflows.

Tests run under node with type stripping, which needs explicit extensions: a `lib/` module that tests import and that imports sibling modules by value must write `./inventory.ts` (allowed by `allowImportingTsExtensions` in `tsconfig.json`); `import type` needs no extension rule change.

There is currently no `lint` script. Do not report lint as passing or required until a supported lint tool and script are added.

The repository contains a GitHub Actions workflow using the package-pinned Bun version and Node.js 24 for frozen install, typecheck, tests, and build. Its presence does not prove that a remote run has passed or that branch protection requires it; verify those separately before making either claim.

If `bun run build` runs while a dev server is active, restart `bun run dev` before final browser checks. The production build rewrites `.next`, which can leave the running dev server serving stale chunks.

If browser verification shows missing page files, empty pages, or unexpected 404/500 errors after a build, check for stale `next-serv` or `homestock` processes and restart the dev server before judging the UI.

If a build fails because a generated `.next` manifest is temporarily missing, check for concurrent builds or stale build state and rerun only after those conditions are understood. A later passing rerun does not by itself explain the earlier failure; report both results when the cause remains unknown.

Prefer navigating to `http://localhost:3000` instead of `http://127.0.0.1:3000` when testing.

## Always-On Development Server

The home server runs `bun run dev`'s script as the `homestock-dev` systemd service from the main checkout (`~/projects/homestock`), on `127.0.0.1:3000`, and publishes it to the tailnet only. When working there:

- It shows the main checkout live, including uncommitted edits. Work in other worktrees appears only after it is merged into that checkout.
- Do not start a second dev server on port 3000. For a worktree, use another `PORT` and set `HOSTNAME=127.0.0.1`; the default binds every interface.
- The service has its own private `.next`, so `bun run build` in the checkout does not disturb it. Build with a throwaway `DATABASE_PATH`.
- Its `data/homestock.db` holds the user's real data. Use a temporary database for tests that write.
- After dependency changes, run `bun install` and `sudo systemctl restart homestock-dev`. Logs: `journalctl -u homestock-dev -f`.
- Never publish it on a public domain or through Tailscale Funnel.

## Stock Logic Checks

- Inventory quantity changes.
- A movement row is created.
- Shopping list suggestions update.
- Stock cannot become negative.

## Auth Checks

- First-user setup still works.
- Login and logout still work.
- Protected routes still call `requireUser` (`tests/account.test.ts` scans pages, routes, and actions).
- Password change signs out other devices, session revoke works, repeated failures lock the username, and account deletion returns to `/setup`. Run `HOMESTOCK_TRUST_PROXY` unset for browser checks; all clients then share one throttle bucket, so clear `login_throttle` or use a fresh database between lockout checks.

## Upload Checks

Under `next start`, files added to `public/uploads` after the server started are not served by `next/image` (the `/_next/image` request returns 400) until the server restarts. This affects item and variant images alike; restart the production server before judging uploaded images in the browser.

- File type and size validation still works.
- Images are resized/converted as expected.
- Stored paths remain browser-accessible.

## Browser Test Credentials

For browser checks that need user authentication:

- Username: `lfmpaes`
- Password: `12345678`

For throwaway local/browser checks that need a first-user setup, use these test-only credentials unless the user provides different ones:

- Username: `tester`
- Display name: `Test User`
- Password: `password123`

Do not assume these credentials exist in the user's normal `data/homestock.db`; they are for temporary databases and disposable test accounts.
