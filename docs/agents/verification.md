# Verification Agent Guide

Read this before browser checks or when touching UI workflows, auth, uploads, stock logic, or shopping list behavior.

## Default Commands

- Run `bun run build` for application/type integration checks.
- Use focused manual browser checks for UI workflows.
- Run `bun run lint` only if the local lint setup is known to work.

If `bun run build` runs while a dev server is active, restart `bun run dev` before final browser checks. The production build rewrites `.next`, which can leave the running dev server serving stale chunks.

If browser verification shows missing page files, empty pages, or unexpected 404/500 errors after a build, check for stale `next-serv` or `homestock` processes and restart the dev server before judging the UI.

Prefer navigating to `http://localhost:3000` instead of `http://127.0.0.1:3000` when testing.

## Stock Logic Checks

- Inventory quantity changes.
- A movement row is created.
- Shopping list suggestions update.
- Stock cannot become negative.

## Auth Checks

- First-user setup still works.
- Login and logout still work.
- Protected routes still call `requireUser`.

## Upload Checks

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
