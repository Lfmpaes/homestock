# HomeStock Feature Checklist

This checklist reflects the current repository implementation, not only the broader PRD. The v1.0 scope, work order, and progress are tracked in `docs/agents/v1.md`. Status meanings:

- `[x]` Implemented in the current app.
- `[~]` Partially implemented or supported by the data model, but missing a complete user workflow.
- `[ ]` Still needed.

## Implemented

### Foundation

- [x] Next.js App Router application with TypeScript.
- [x] Local SQLite persistence through `better-sqlite3`.
- [x] Automatic database directory creation and schema migration at startup.
- [x] WAL mode and foreign key support enabled for SQLite.
- [x] Default category and location seeding.
- [x] Local upload directory creation under `public/uploads`.
- [x] Responsive global app shell with desktop sidebar and mobile bottom navigation.
- [x] English and Brazilian Portuguese UI copy through `lib/i18n.ts`.
- [x] Root redirect flow that sends first-time users to setup, unauthenticated users to login, and authenticated users to the dashboard.

### Authentication

- [x] First-user local setup flow.
- [x] Local username/password authentication as the intended auth model.
- [x] Username and display name capture during setup.
- [x] Password hashing with `scrypt`.
- [x] Username/password login.
- [x] Session table and HTTP-only session cookie.
- [x] Session expiration.
- [x] Protected app pages through `requireUser`.
- [x] Sign out action that clears the session.

### Inventory Data Model

- [x] Categories and subcategories table.
- [x] Storage locations table.
- [x] Item types with category, control unit, target quantity, minimum quantity, default location, image, notes, archive flag, and timestamps.
- [x] Product variants with brand, commercial name, package size, package unit, barcode field, preferred flag, image, notes, archive flag, and timestamps.
- [x] Inventory batches with quantity, location, purchase date, expiration date, unit price, currency, notes, and timestamps.
- [x] Immutable inventory movements with movement type, quantity delta, before/after quantities, reason, and timestamp.
- [x] Shopping list items with manual/auto source, requested quantity, status, notes, and timestamps.

### Inventory Workflow

- [x] Inventory page with item search.
- [x] Inventory page category filter for Food and Cleaning.
- [x] Item creation form.
- [x] Category selection during item creation.
- [x] Initial product variant creation when creating an item.
- [x] Initial batch creation when creating an item.
- [x] Initial quantity capture.
- [x] Tracking unit selection.
- [x] Target quantity and minimum quantity capture.
- [x] Default location selection.
- [x] Brand, product name, package size, and package unit capture.
- [x] Notes capture.
- [x] Item image upload from file/camera input.
- [x] Inventory card display with image or category placeholder.
- [x] Aggregated current stock per item type.
- [x] Variant count per item type.
- [x] Stock status calculation: adequate, below target, low, out of stock, and not configured.
- [x] Suggested purchase quantity calculation from target minus current quantity.
- [x] Quick `+1` stock adjustment.
- [x] Quick `-1` stock adjustment.
- [x] Negative stock prevention.
- [x] Batch consumption order prioritizing nearest expiration dates when available.
- [x] Movement history rows written for initial stock, quick add, quick consume, purchase, and shopping-list purchase confirmation.

### Purchases

- [x] Register purchase form.
- [x] Add purchase quantity to the selected item.
- [x] Optional purchase date capture.
- [x] Optional expiration date capture.
- [x] Optional unit price capture.
- [x] Optional purchase location capture.
- [x] Optional purchase notes capture.
- [x] Purchase action creates a new inventory batch.
- [x] Purchase action writes a movement record.

### Dashboard

- [x] Dashboard page.
- [x] Signed-in user display.
- [x] Item type count.
- [x] Total unit count.
- [x] Below-target count.
- [x] Out-of-stock count.
- [x] Needs-attention section for below-target, low-stock, and out-of-stock items.
- [x] Recent movement preview.
- [x] Quick navigation to add item and shopping list.

### Shopping List

- [x] Shopping list page.
- [x] Automatic suggestions from target stock gaps.
- [x] Manual shopping list item form.
- [x] Manual item can reference a tracked item.
- [x] Manual item can be a free-form note.
- [x] Requested quantity capture for manual items.
- [x] Open list display with item, category, current quantity, target quantity, notes, and requested quantity.
- [x] Confirm purchased tracked list items.
- [x] Confirmation adds stock to inventory.
- [x] Confirmation writes a purchase movement.
- [x] Confirmation marks persisted manual list items as purchased.
- [x] Hide automatic suggestions, and restore them from a "Hidden suggestions" section.
- [x] Change the requested quantity of an automatic suggestion before confirming (override cleared when the suggestion ends or is confirmed).
- [x] Edit and remove manual items; complete free-form items without inventory changes.
- [x] Recently bought items (last 7 days) can be put back on the list; stock added by a confirmation stays.
- [x] Confirmation chooses brand or version (or creates one), location, purchase date, expiration date, and price.
- [x] Filter by group and group the list by category, kept in the query string.
- [x] Copy as text, download text or CSV, and a print-friendly view.

### History

- [x] Movement history page.
- [x] Latest movement list.
- [x] Item name and product name display.
- [x] Movement type display.
- [x] Timestamp display.
- [x] Reason display.
- [x] Quantity delta display.
- [x] Before/after quantity display.

### Settings and Export

- [x] Settings page.
- [x] Current local account display.
- [x] Appearance preference with system, light, and dark modes.
- [x] Theme preference stored locally per device.
- [x] Interface language preference (English and Brazilian Portuguese), stored per device with `Accept-Language` fallback.
- [x] CSV inventory export route.
- [x] CSV export includes item, category, current quantity, target, minimum, unit, and status.
- [x] CSV response includes download headers.

### Image Handling

- [x] Image type validation for JPEG, PNG, WebP, HEIC, and HEIF.
- [x] Maximum upload size validation.
- [x] Image auto-rotation.
- [x] Image resize to fit within 1600x1600.
- [x] WebP conversion and compression.
- [x] Randomized uploaded image filenames.

### Documentation and Design Assets

- [x] README with current app status and setup instructions.
- [x] PRD document.
- [x] MVP implementation plan.
- [x] Design direction documents and generated reference screens.
- [x] App icon asset.

## Partially Implemented

- [x] Product variants ("brands & sizes") can be added, edited, archived, restored, and marked as usual from the item detail page, and chosen when registering a purchase. Shopping-list confirmation can choose a variant too.
- [x] Inventory batches are listed on the item detail page ("What you have") with details editing, exact-amount corrections, finish, discard/expired, transfers, and undo.
- [x] Expiration dates are captured on purchases and used for consumption order, with expired and "expires soon" states on inventory cards and item details, a "Use soon" dashboard section, first-to-use purchase suggestions, inventory expiration filters/sorting, configurable expiration alert window and time zone, and local in-app expiration notifications.
- [~] Unit price can be captured on purchases, but price/cost information is not surfaced in reports or item details.
- [x] Barcode is a manual text field on each variant and is searchable on the inventory page (scanning is post-v1.0).
- [x] Item type, category, location, and product variant archive/restore workflows are available (variants can be archived only when out of stock, and an item keeps one active variant).
- [x] Search, filtering, and sorting exist for inventory (name, brand, barcode, notes, group, subgroup, spot, status, expiration, missing photo, archived) and history (item, group, change type, date range, pagination), plus category filter/grouping on the shopping list.
- [x] Settings page covers appearance, language, household preferences (`/settings/preferences`: currency, time zone, expiration alert window, correction reason requirement), account and security management, household groups/spots, and backup/import/export (`/settings/data`).
- [x] Responsive layout is implemented, and the minimal PWA (installability and offline reading) is in place. The offline write queue is intentionally out of scope for v1.0.

## Still Needed

### Account and Security

- [x] Password change flow (requires the current password and signs out other devices).
- [x] Account deletion flow (current password plus typed username; erases all data and returns to first-run setup).
- [x] Export-before-deletion workflow: both the full ZIP backup and CSV export are offered before account deletion.
- [x] Session management UI for viewing/revoking active sessions, with a sign-out-other-devices action.
- [x] Lockout for repeated failed login attempts, stored in SQLite (per username and per client).
- [x] CSRF/XSS/redirect review of server actions and routes (`docs/security.md`).
- [x] CSV formula-injection protection in exports (`lib/csv.ts`).
- [x] Automated check that uploads strip EXIF/GPS metadata.
- [x] Record the responsible user on inventory movements. (WP1: `inventory_movements.user_id`, history display comes in WP7.)

### Categories, Subcategories, and Locations

- [x] Category management UI.
- [x] Subcategory management UI.
- [x] Assign item types to subcategories.
- [x] Location management UI.
- [x] Location archive/restore.
- [x] Category archive/restore.
- [x] Additional category support beyond Food and Cleaning in the UI.

### Item and Product Management

- [x] Item detail page.
- [x] Edit item type details.
- [~] Archive/restore item types is implemented; permanent deletion remains unavailable to preserve related records.
- [x] Replace or remove item images.
- [x] Add product variants to existing items.
- [x] Edit product variants.
- [x] Archive/restore product variants (permanent deletion stays unavailable to preserve history).
- [x] Mark preferred variant (exactly one per item, shown on shopping suggestions and used as the default).
- [x] Variant-level image management.
- [x] Variant-level barcode entry (manual text).
- [x] Show active variant quantities under an item.
- [x] Choose a specific variant when registering purchases, with an inline option to create a new one.
- [x] Choose a specific variant when confirming shopping-list purchases.

### Stock and Batch Management

- [x] Batch detail view ("What you have" on the item detail page, with a "show finished" toggle).
- [x] Edit batch purchase date, expiration date, unit price, and notes. Quantity changes only through movements and the storage spot only through transfers; detail edits are recorded as audit events.
- [x] Manual correction workflow with explicit correction reason (`correction` movement).
- [x] Mark a batch/package as finished (`finished` movement).
- [x] Move stock between locations (`transfer_out` + `transfer_in` under one operation id).
- [x] Record thrown-away and expired stock as distinct movement types.
- [~] Support richer quantity adjustments than fixed `+1` and `-1`: exact amounts, finish, disposal, and transfers exist; free-form add/consume amounts on the inventory cards do not.
- [~] Optional fractional quantity support: REAL storage assessed, domain code rounds to 3 decimals and accepts fractional input; the UI stays whole packages (post-v1.0).
- [x] Reversal movements for corrections (`reversal` movements linked to the original and grouped by operation; no edits or deletes of originals).
- [x] Prevent inconsistent batch totals: every quantity change writes a movement with item-level before/after in one transaction, and undo is refused when it would go below zero.
- [x] Record item, target, minimum, and brand/version changes in history (`inventory_events`).

### Expiration and Waste Reduction

- [x] Approaching-expiration dashboard section. ("Use soon" lists expired items, then items expiring within 7 days.)
- [x] Expiration date filters.
- [x] Expiration date sorting.
- [x] Expiration alerts (local in-app notification center `/notifications`, responsive badge, configurable alert window/time zone, and per-item notification toggle).
- [x] Expired item state. (Expired and "expires soon" states with text and icon on inventory cards and item details; fixed 7-day window.)
- [x] Batch consumption suggestions based on nearest expiration. (The item page marks the purchase to use first; expired stock is never recommended.)

### Shopping List

- [x] Edit manual shopping list items.
- [x] Remove manual shopping list items.
- [x] Mark manual free-form items as purchased/completed without inventory changes.
- [x] Restore hidden automatic suggestions.
- [x] Choose purchase variant, location, purchase date, expiration date, and price when confirming a shopping-list item.
- [x] Shopping-list filtering or grouping by category (not by location).
- [ ] Multiple shopping lists, if future scope requires them.
- [x] Share/export shopping list beyond textarea copy (text, CSV, print view).

### History and Reporting

- [x] History filters by item.
- [x] History filters by category (including subcategories and archived categories).
- [x] History filters by movement type (and detail edits).
- [x] History filters by date range.
- [x] History pagination (25 complete entries per page, URL-persisted).
- [x] Bidirectional links between undone changes and their originals, plus responsible user display.
- [ ] Movement detail view.
- [ ] Inventory valuation or spending reports if price data becomes productized.
- [ ] Consumption trend reports.

### Import and Export

- [x] CSV import (with downloadable template, per-row validation errors, and attributed initial-stock movements).
- [x] Richer CSV export options.
- [x] Export product variants.
- [x] Export batches.
- [x] Export movement history (including operations, reversals, users, and audit events).
- [x] Export shopping list (text and CSV).
- [x] Full local backup/restore workflow (ZIP archive with SQLite snapshot + uploads, password-confirmed restore with schema migrations).

### Automation and PWA

- [ ] Barcode scanning.
- [ ] Barcode lookup or product autofill.
- [x] PWA manifest and icons (`app/manifest.ts`, `public/icons/`).
- [x] Service worker (`public/sw.js`): app shell and recently viewed pages, network-first, cleared on sign-out.
- [x] Offline read behavior: saved pages open offline with an offline indicator; unsaved pages show a localized offline page.
- [ ] Offline write queue/sync behavior.
- [x] Installable mobile experience polish (Android and iOS home screen metadata, theme color, maskable and Apple touch icons).
- [x] Local in-app notifications for out of stock, low stock, expiring soon, and expired items (with per-item toggle; push notifications remain post-v1.0).

### Quality, Testing, and Operations

- [x] Versioned database migrations with upgrade tests. (WP1: `lib/migrations.ts`, `tests/migrations.test.ts`.)
- [x] Docker/compose deployment and production deployment guide. (`Dockerfile`, `compose.yaml`, `docs/deployment.md`.)
- [x] Backup/restore operator documentation (`docs/backup-restore.md` covers both the in-app backup/restore flow and manual SQLite/uploads procedures).
- [~] Changelog, versioning policy, and README screenshots are in place for `0.1.0` (`CHANGELOG.md`, `package.json`, `docs/screenshots/`); `1.0.0` waits for UI design re-evaluation.

- [x] Automated tests for first-user setup, login, logout, protected routes, password change, lockout, session revocation, and account deletion.
- [x] Database-backed tests cover full transactional item creation (`createItem`), stock aggregation across variants, variant archive/restore, preferred-variant uniqueness, and purchases into a chosen variant.
- [x] Database-backed tests cover item detail updates, archive/restore behavior, and stock/history preservation.
- [x] Automated tests for transactional quick adjustments across variants and negative-stock prevention.
- [x] Automated tests cover initial-stock item creation, quick-adjustment, purchase, shopping-confirmation, correction, finish, disposal, transfer, and reversal movements (`tests/inventory.test.ts`, `tests/batches.test.ts`).
- [x] Automated tests cover shopping suggestion generation, hide/restore, quantity override, manual edit/remove, free-form completion/unmark, tracked purchase confirmation, and replay prevention (`tests/shopping.test.ts`).
- [x] Automated tests cover image processing (resize, orientation, metadata stripping) and upload file type and 5 MB size validation (`tests/uploads.test.ts`).
- [x] Automated tests for CSV escaping, formula neutralization, full exports, import validation/round-trip, and authenticated export routes (`tests/csv.test.ts`, `tests/csv-import-export.test.ts`, `tests/account.test.ts`).
- [x] Responsive UI verification for dashboard, inventory, item detail, add forms, shopping list, history, notifications, settings (all subpages), setup, login, and 404 across 320–1640px (`en`/`pt-BR`, light/dark).
- [x] Accessibility review (WCAG 2.2 AA) for forms, navigation, contrast, keyboard usage, touch targets, and screen-reader labels.
- [~] A GitHub Actions workflow is present for frozen install, lint, typecheck, tests, build, and Docker image build, but a successful remote run and branch protection have not been verified yet.
- [x] ESLint 9 with `eslint-config-next` configured (`bun run lint`, `--max-warnings=0`, enforced in CI).

## Long-Term Deferred

These features are intentionally last priority. Keep the current product direction focused on the local single-household/single-user workflow unless this priority changes explicitly.

### Household and Collaboration

- [ ] Household entity and household setup.
- [ ] Household naming and settings.
- [ ] Household language, time zone, currency, and measurement-system settings.
- [ ] Multiple users per household.
- [ ] Invite flow.
- [ ] Roles and permissions: administrator, member, viewer.
- [ ] Authorization boundaries between households.
- [ ] Multi-household support, if required by future scope.
- [ ] Conflict handling for simultaneous household updates.
