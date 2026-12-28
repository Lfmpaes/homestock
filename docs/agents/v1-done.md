# v1.0 Completed Work Packages

History of finished v1.0 packages, moved from `docs/agents/v1.md`. Not required reading for new work.

### WP1 — Schema foundation

Why first: `migrate()` in `lib/db.ts` only runs `CREATE TABLE IF NOT EXISTS`, so any column change after release breaks existing installs. Movements also don't record who made them (PRD FR-07, FR-15).

Guides: `domain.md`, `verification.md`.

- [x] Add versioned migrations (for example `PRAGMA user_version` plus an ordered list of numbered migration functions), each run in a transaction. The current schema becomes the baseline migration; existing databases are detected and stamped without data loss.
- [x] Add `user_id` (nullable, references `users`) to `inventory_movements` and pass the current user through `lib/inventory.ts` mutations.
- [x] Add an upgrade test: build a database with the pre-WP1 schema, run migrations, and assert that data is preserved and the version is stamped.
- [x] Update `docs/agents/domain.md` to describe the new migration convention, replacing the "safe to run repeatedly in `migrate()`" rule.

### WP2 — Product variants (FR-05, FR-08)

Guides: `domain.md`, `ui.md`.

- [x] Add a variant to an existing item from the item detail page (brand, commercial name, flavor/scent/version, package size and unit, barcode text, notes).
- [x] Edit a variant.
- [x] Archive and restore a variant. Archived variants remain in history and keep their batches readable.
- [x] Mark one preferred variant per item type and use it in shopping suggestions.
- [x] Variant image upload, replacement, and removal (reuse `lib/uploads.ts` and the image-reference counting in `lib/items.ts`).
- [x] Barcode as a manual text field, searchable later in WP6 (no scanner).
- [x] Choose a variant when registering a purchase, with the preferred variant as the default and a way to create a new variant inline.
- [x] Tests: multiple variants aggregate correctly, archive keeps history, only one preferred variant exists per item, purchases go into the chosen variant, and migration 3 upgrades existing data (`tests/variants.test.ts`, `tests/migrations.test.ts`).

Notes: UI wording is "Brands & sizes" (see `ui.md`); archive and preferred rules are in `domain.md`. Shopping-list confirmation still stocks the preferred variant; WP5 adds the variant choice there by passing `productVariantId` to `addItemStock`.

### WP3 — Batches and audit-safe corrections (FR-07, FR-09, FR-15)

Guides: `domain.md`, `ui.md`.

- [x] List batches on the item detail page: variant, quantity, location, purchase date, expiration date, price, and notes.
- [x] Edit batch metadata (location, dates, price, notes). Quantity changes only through movements.
- [x] Set an exact quantity with a numeric input, written as a correction movement with a reason.
- [x] "Mark as finished" for a batch.
- [x] Record discarded and expired disposal as distinct movement types with reasons.
- [x] Transfer stock between locations, recorded as movements and keeping item totals unchanged.
- [x] Reverse a movement with a new compensating movement that links to the original. Never edit or delete the original.
- [x] Record target, minimum, and product changes in history (as non-stock events or a separate audit table; document the choice in `domain.md`).
- [x] Tests: corrections, transfers, reversals, and negative-stock prevention across all new paths.

Notes: stock changes live in `lib/batches.ts` (history reads in `lib/history.ts`, audit events in `lib/events.ts`); the model, reversal rules, and the fractional-quantity assessment are in `domain.md`. Migration 5 adds operation and reversal links to movements and the `inventory_events` table. UI wording is "What you have" for batches and "Undo" for reversals. WP4 can build on `getItemBatches` and the batch rows on the item page; WP7 on `getHistoryEntries` options (`limit`, `offset`, `itemTypeId`); WP9 should export `inventory_events` and the new movement columns.

### WP4 — Expiration tracking (FR-12, FR-14)

Guides: `domain.md`, `ui.md`.

- [x] Expired and expiring-soon states per batch and per item, shown on inventory cards and the item detail page without relying on color alone.
- [x] Dashboard section for expired and expiring-soon items.
- [x] Alert window setting, defaulting to 7 days until WP10 adds preferences.
- [x] Highlight "consume this batch first" (nearest expiration) on item detail.
- [x] Tests: state calculation at the boundary days, using the configured time zone or local server time.

Notes: rules live in `lib/expiration.ts` (summary in `domain.md`). The alert window is the single constant behind `getExpirationContext`, fixed at 7 days with no settings screen; WP10 replaces that function's values with the alert-window and time-zone preferences. "Today" is the server's local day (`TZ`, documented in `docs/deployment.md`). "Use this first" skips expired stock, while quick -1 still consumes the nearest date first, expired included. WP6 can filter and sort on `item.expiration`; WP10 can build indicators on `getExpiringItems`.

### WP5 — Shopping list lifecycle (FR-11, FR-17)

Guides: `domain.md`, `ui.md`.

- [x] Edit and remove manual items.
- [x] Complete free-form items without inventory changes.
- [x] Unmark a purchased item.
- [x] Restore hidden automatic suggestions.
- [x] Change the requested quantity of a suggestion before confirming.
- [x] Confirm with variant, location, purchase date, expiration date, and price (reuse the WP2 purchase form pieces).
- [x] Filter or group the list by category.
- [x] Export the list as text or CSV, plus a print-friendly view.
- [x] Tests: suggestion generation, hide/restore, quantity override, edit/remove, free-form completion, unmark, confirmation with variant and metadata, replay prevention, and CSV export (`tests/shopping.test.ts`).

Notes: domain logic is in `lib/shopping.ts` (rules in `domain.md`). No schema change: per-suggestion state uses the existing `shopping_list_items` table. Exports are `/api/export/shopping-list?format=txt|csv` and the print view is `/shopping-list/print`; both honor the `category` and `group` query parameters of the list page.

### WP6 — Inventory search, filters, and sorting (FR-13)

Guides: `ui.md`.

- [x] Search by item name, brand, commercial name, version, barcode, category/subcategory, location, and notes.
- [x] Filters: group (category), smaller group (subcategory), storage spot (location), stock status, expiration (expiring soon / expired / any), missing photo, and archived, kept in the URL query string.
- [x] Sorting: name (default, stable for quick `+/-`), lowest stock, largest gap from target, nearest expiration, and recently updated.
- [x] Expandable card summary (`<details>`) showing active brands/versions, quantities, locations, and expiration dates via a bulk query.

Notes: pure query/filter/sort/summary module lives in `lib/inventory-query.ts` (covered by `tests/inventory-query.test.ts`); `getInventoryItems` in `lib/db.ts` remains backward-compatible for existing callers.

### WP7 — History filters and pagination (FR-15)

Guides: `ui.md`.

- [x] Filters by item, category, movement type, and date range, kept in the URL.
- [x] Pagination to replace the fixed `getMovements(100)` limit (25 complete entries per page, never splitting grouped operations).
- [x] Show the responsible user (from WP1) and bidirectional links to related reversals/originals (from WP3) that work across pages and preserve navigation context.

Notes: `getHistoryPage`, `parseHistoryView`, `historyQuery`, `historyChoices`, and allowlisted undo error codes (`historyUndoCode` / `historyUndoErrors`) live in `lib/history.ts`, covered by `tests/history.test.ts`.

### WP8 — Account and security (FR-01, PRD §13 security and privacy)

Guides: `verification.md`, `docs/security.md`.

- [x] Change password, which requires the current password and revokes other sessions.
- [x] List and revoke active sessions.
- [x] Rate-limit or lock out repeated failed logins (local, stored in SQLite).
- [x] Delete the account, with an offer to export data first. The CSV export is linked now; add the WP9 backup download link at the marked hook in `app/settings/account/page.tsx`.
- [x] Review CSRF/XSS exposure of server actions and routes; neutralize CSV formula injection (`=`, `+`, `-`, `@`) in all exports.
- [x] Test that uploads strip EXIF/GPS metadata.
- [x] Tests: setup, login, logout, protected routes, password change, and lockout.

### WP9 — Backup, import, and export (FR-17)

Guides: `domain.md`, `docs/security.md`.

- [x] Download a full backup (consistent SQLite snapshot plus `public/uploads`) as one ZIP archive (`GET /api/backup`, `fflate@0.8.4`).
- [x] Restore from a backup with current-password confirmation, login throttling, strict ZIP32/zip-bomb/path-traversal checks, schema version checks, migrations applied, live-safe transactional table copy, and private-directory image staging/rollback.
- [x] Export inventory, variants, batches, movements (with `user_id`, `operation_id`, `reverses_movement_id`), `inventory_events`, and shopping list as CSV using `toCsv` from `lib/csv.ts` (`Cache-Control: no-store`).
- [x] Import items from CSV with a downloadable template (`/api/export/import-template`), per-row validation errors, all-or-nothing transaction, 3-decimal quantity checks, and initial stock written as `initial_stock` movements.
- [x] UI on `/settings/data`, backup link at the account-deletion hook in `app/settings/account/page.tsx`, restore notice on `/login`, updated `docs/backup-restore.md`, and tests (`tests/backup.test.ts`, `tests/csv-import-export.test.ts`).

### WP10 — Preferences and in-app notifications (FR-02 single-user subset, FR-10, FR-16)

Guides: `ui.md`, `domain.md`.

- [x] Migration 6 (`app_preferences` singleton table + `item_types.notifications_enabled` toggle) with upgrade & constraint tests (`tests/migrations.test.ts`, `tests/backup.test.ts` v5→v6 restore).
- [x] Household preferences (`/settings/preferences`): currency (automatic by language or explicit ISO 4217 code), IANA time zone (automatic or chosen), expiration alert window (`0–365` days), and whether correction reasons are required.
- [x] Consistent date, timestamp, and currency formatting across the app (including History date-range filters and shopping print date respecting the configured time zone, and atomic currency stamping on purchases, confirmations, CSV imports, and sample data).
- [x] Local in-app notification center (`/notifications`, added to `public/sw.js` `v2`) and responsive Alerts indicator/badge (`99+` cap) in `AppShell` covering expired, expiring soon, out of stock, and low stock, plus audited per-item notification toggles (`tests/preferences-notifications.test.ts`).

### WP11 — Minimal PWA (FR-18 subset)

Guides: `ui.md`, `branding.md`.

- [x] Web app manifest and icons built from the existing app icon.
- [x] Installable on Android and iOS home screens.
- [x] Service worker that caches the app shell and recently viewed pages for offline reading, with a clear offline indicator. No offline write queue in v1.0.

### WP12 — Quality, accessibility, and test coverage

Guides: `verification.md`, `ui.md`.

- [x] Filled remaining automated test gaps: extracted transactional `createItem` with full opening-stock/rollback/precision tests (`tests/inventory.test.ts`), upload MIME/5 MB validation (`tests/uploads.test.ts`), CSV export route/helper coverage (`tests/csv-import-export.test.ts`), and `generateMetadata` auth guard (`tests/account.test.ts`).
- [x] WCAG 2.2 AA accessibility review across all screens (784+ automated Playwright/axe checks across 320–1640px, light/dark, `en`/`pt-BR`, 1,180+ keyboard tab stops, skip-to-content visible focus, >=44px touch targets, >=5.00:1 text contrast, localized page titles and `app/not-found.tsx`).
- [x] Responsive verification of every page on phone (320/390px), tablet (768/1024px), and desktop (1640px) with zero horizontal overflow.
- [x] Confirmed zero hard-coded user-facing UI text outside `lib/i18n.ts` across all pages and components (including localized 404).
- [x] Adopted ESLint 9 with `eslint-config-next` (`eslint.config.mjs`, `bun run lint` with `--max-warnings=0`, enforced in `.github/workflows/ci.yml`), recorded in `AGENTS.md`, `decisions.md`, and `verification.md`.
- [x] Benchmarked scaled dataset (500 items, 750 variants, 1,500 batches, 3,000 movements) and added URL-persisted pagination (48 items/page) to `/inventory`.
