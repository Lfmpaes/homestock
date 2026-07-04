# AGENTS.md

Guidance for AI coding agents working on HomeStock. Treat this as a living project guide: update it when implementation choices become settled, and keep uncertain or planned details clearly marked.

## Project Snapshot

HomeStock is a local-first household inventory manager for groceries, pantry staples, cleaning products, and other household consumables.

Current stack:

- Next.js 15 App Router
- React 19
- TypeScript with `strict` enabled
- SQLite through `better-sqlite3`
- Bun as the package manager/runtime entry point
- Server actions for most form mutations
- Global CSS in `app/globals.css`
- Local uploads stored under `public/uploads`
- SQLite database created under `data/homestock.db` unless `DATABASE_PATH` is set
- Development server bootstrapped through `scripts/dev-server.cjs` so the local process title is `homestock` for IDE/server discovery tools

Core product docs:

- `README.md` for current feature status and setup
- `PRD.md` for product requirements and domain language
- `PLAN.md` and `CHECKLIST.md` for implementation direction
- `design/DESIGN.md` for the current design system
- `design/*/code.html` for generated reference screens

## Prior Chat Context

This file was created without direct access to previous chats outside the current thread. Style and design guidance below is inferred from the repository, product docs, and existing code.

When a future chat reveals a stable user preference, add it here under "Working Preferences" or "Design Preferences" instead of relying on memory from the conversation.

## Working Preferences

- Prefer pragmatic, incremental changes over broad rewrites.
- Preserve the local-first, self-hosted MVP direction unless the user explicitly changes it.
- Keep code close to the existing patterns before introducing new abstractions.
- If a dev server is already running, avoid killing or restarting it unless the task requires it; assume it may be running in a separate terminal managed by the user.
- Avoid speculative features that are only planned in the PRD unless the task asks for them.
- Make household workflows fast and obvious: adding stock, consuming stock, checking what is low, and building a shopping list should stay low-friction.
- Favor readable code and explicit domain names over clever generalization.
- Keep the project open to growth. If a decision is not settled yet, document the assumption in code or docs instead of hard-coding a narrow future.

## Design Preferences

HomeStock follows the "Organized Living" / "Mindful Utility" direction from `design/DESIGN.md`.

Use these principles when touching UI:

- Calm, practical, household-oriented interface.
- Teal/sage as the primary family, amber for food/pantry context, soft cyan for cleaning context.
- Modern, efficient, tactile feel with soft surfaces and restrained depth.
- Mobile experience matters; kitchen, pantry, bathroom, and laundry-room use cases should be quick on a phone.
- Keep dense information scannable rather than decorative.
- Use clear hierarchy, generous spacing, and strong labels for inventory data.
- Cards are appropriate for individual inventory items, forms, and compact panels.
- Use status chips and progress bars for stock state.
- Keep touch targets comfortable, especially quantity steppers and primary actions.
- UI changes must work in `light`, `dark`, and `system` theme modes.
- Prefer existing CSS variables in `app/globals.css` over hardcoded color values so both themes stay consistent.
- Keep top-level app page headers compact. Prefer a single clear title, and only add eyebrow/subtitle copy when it adds useful context that is not already obvious from the page.
- When header actions would otherwise wrap awkwardly on narrower widths, prefer icon-only controls with accessible labels over stacked text buttons.
- On mobile, keep top-level page titles and primary header actions aligned compactly; one row is preferred when actions are icon-only.
- Mobile bottom navigation should expose all primary app destinations, including Settings.
- Avoid browser-default file input presentation in product UI. Wrap uploads in a custom-styled control that matches the rest of the interface.
- Make filter and segmented controls resilient to narrower widths and longer labels. Avoid one-off inline sizing that forces awkward wrapping or text overflow.
- Inventory filters should have a deliberate mobile layout: search first, compact icon actions, and category segmented controls on a stable row.

Existing CSS tokens live in `app/globals.css`; prefer extending those tokens/classes over adding isolated one-off styling.

## Branding Assets

- Logo source files live in `logo/`.
- `logo/logo-v3.svg` is the current default HomeStock brand mark and should be the source used for app branding and README usage.
- `public/homestock-icon.svg` is the public app icon used by Next metadata and in-app branding, and should stay aligned with `logo/logo-v3.svg`.
- `logo/pantry.svg` is the standalone pantry mark without the rounded square app icon background.
- `logo/pantry-outlined.svg` is the standalone pantry mark for white or light backgrounds, including the README title. Its sage outline should remain exterior-only so inner pantry objects keep their original visual size.
- Preserve transparent backgrounds for standalone logo marks. Do not add white canvas paths around SVG artwork unless a specific export target requires it.
- Use the established sage family for logo outlines; the current outline color is `#8DAA7E`.
- When editing traced SVG logos, render them on both transparent/dark and white backgrounds before finishing, since path strokes can introduce unwanted interior lines or make white shapes disappear.

## Code Style

- Use TypeScript throughout. Keep `strict` compatibility.
- Use the `@/*` path alias for project imports.
- Prefer server components by default in `app/` pages.
- Use server actions in `lib/actions.ts` for form mutations unless a client-side interaction truly needs client state.
- Keep database access in `lib/db.ts` or a nearby domain helper if that file becomes too large.
- Keep authentication concerns in `lib/auth.ts`.
- Keep upload/image processing concerns in `lib/uploads.ts`.
- Do not introduce a new state manager, ORM, UI kit, or styling framework without a clear reason and user approval.
- Use plain form submissions and progressive enhancement where practical.
- Use client components for truly client-side UI preferences or interactions, such as per-device theme selection. Keep those preferences local when they are not account or household data.
- Revalidate affected routes after mutations with `revalidatePath`.
- Redirect after successful form mutations when that matches the existing flow.

## Data And Domain Rules

- Item types represent the generic household need, such as milk or dishwashing liquid.
- Product variants represent brand/package details.
- Batches represent purchased stock and optional expiration or price details.
- Inventory movements are the audit trail. Any stock-changing behavior should write a movement record.
- Stock-affecting writes should stay inside `db.transaction(...)` blocks so batch updates and movement records remain consistent.
- Current stock is derived from batch quantities.
- Target quantity and minimum quantity drive shopping suggestions and low-stock states.
- Stock should never go below zero.
- Keep support for future categories beyond food and cleaning by respecting `category_key = 'custom'`.
- Database schema changes should be added in `migrate()` in `lib/db.ts` and remain safe to run repeatedly.
- Default seed data should stay idempotent so local databases can initialize without duplicate categories or locations.

## UI Copy

- Use plain household language.
- Keep implementation details out of normal product screens. Avoid terms like "SQLite", "database", "uploads", "self-hosted", "local", "variant", "batch", "movement", "target quantity", and "manual" unless the screen is explicitly technical or administrative.
- Prefer household wording over inventory-system wording. For example: "Preferences" over "Configuration", "Recent changes" over "Recent movement", "Keep on hand" over "Target quantity", "Restock soon" over "Below target", and "Saved item" over "Tracked item".
- Prefer action labels like "Add item", "Add purchase", "Save item", and "Sign out".
- Avoid technical wording in user-facing screens unless the page is explicitly administrative.
- Keep page subtitles useful and short.
- Preserve the product tone: calm, practical, direct.
- Settings should feel like everyday product preferences, not an admin console, unless the task specifically asks for an admin surface.
- Translate stored technical values at the display boundary instead of showing raw internal strings to users.

## Commands

Use Bun:

```bash
bun install
bun run dev
bun run build
```

`bun run dev` uses the custom `scripts/dev-server.cjs` bootstrap instead of plain `next dev`.

There is a `bun run lint` script, but it currently calls `next lint`; this may require lint setup changes with the installed Next.js version. If lint fails because the command is unavailable or unconfigured, report that separately from code failures.

## Verification

For most changes, run the most relevant command available:

- `bun run build` for application/type integration checks.
- Focused manual browser checks for UI workflows.
- `bun run lint` only if the local lint setup is known to work.

If `bun run build` runs while a dev server is active, restart `bun run dev` before final browser checks. The production build rewrites `.next`, which can leave the running dev server serving stale chunks.

If browser verification shows missing page files, empty pages, or unexpected 404/500 errors after a build, check for stale `next-serv` or `homestock` processes and restart the dev server before judging the UI.

When changing stock logic, verify:

- Inventory quantity changes.
- A movement row is created.
- Shopping list suggestions update.
- Stock cannot become negative.

When changing auth, verify:

- First-user setup still works.
- Login and logout still work.
- Protected routes still call `requireUser`.

When changing uploads, verify:

- File type and size validation still works.
- Images are resized/converted as expected.
- Stored paths remain browser-accessible.

For browser checks that need user authentication, use the following testing credentials:

- Username: `lfmpaes`
- Password: `12345678`

Prefer navigating to `http://localhost:3000` instead of `http://127.0.0.1:3000` when testing

For throwaway local/browser checks that need a first-user setup, use these test-only credentials unless the user provides different ones:

- Username: `tester`
- Display name: `Test User`
- Password: `password123`

Do not assume these credentials exist in the user's normal `data/homestock.db`; they are for temporary databases and disposable test accounts.

## Files To Avoid Committing Unless Intended

Generated or local runtime data should usually stay out of commits:

- `data/`
- `public/uploads/`
- `.next/`
- `node_modules/`

## Living Decisions

Use this section to record choices as they become real.

- Testing framework: not selected yet.
- Lint/format setup: not settled yet.
- Multi-user household model: planned, not implemented.
- Barcode scanning: planned, not implemented.
- Offline/PWA behavior: planned, not fully implemented.
- Advanced expiration workflows: planned, not fully implemented.
- Component library: none selected; current UI is custom React plus global CSS.

## Agent Maintenance Rule

If you learn a stable convention while working, update this file in the same change when it helps future agents. Keep updates specific, current, and reversible. Do not turn temporary implementation details into permanent rules.
