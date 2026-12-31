# Changelog

All notable changes to HomeStock are documented in this file.

## Versioning Policy

HomeStock follows [Semantic Versioning (SemVer)](https://semver.org/):

- **MAJOR (`X.0.0`)**: breaking changes to deployment requirements, configuration, backup formats, or manual upgrade steps. Database schema upgrades remain forward-compatible via versioned migrations whenever possible.
- **MINOR (`1.X.0`)**: new user-facing features, workflows, exports, or preferences added in a backward-compatible way (including additive SQLite migrations).
- **PATCH (`1.0.X`)**: bug fixes, security patches, accessibility and responsive refinements, and documentation updates.

## [1.0.0-rc3] - 2026-12-31

Third release candidate for `v1.0.0`, fixing production image delivery, adding container health checks and Docker CI smoke coverage, closing the remaining free-text redirect errors, and polishing release documentation.

### Added

- **Authenticated disk-backed upload delivery:** photos are stored in `UPLOADS_DIR` (defaulting to `data/uploads/`, with seamless fallback to legacy `public/uploads/` files) and served through `app/uploads/[name]/route.ts`. This eliminates the production `next start` / Docker 404 on newly uploaded or restored photos and protects photos behind session authentication.
- **Health endpoint:** lightweight `GET /api/health` (`SELECT 1` SQLite check, `Cache-Control: no-store`, no household data) used by the Docker `HEALTHCHECK`.
- **Docker smoke test in CI:** GitHub Actions now runs a real container smoke test covering the healthcheck, `/setup`, an unauthenticated `/uploads/` response of `401`, and an in-container `reset-password.ts` check.
- **Fixed redirect error codes:** `lib/action-errors.ts` now supplies fixed error codes across remaining inventory, item detail, shopping list, and settings redirects, closing free-text URL error spoofing.

### Changed

- **Docker and Compose upload storage:** uploads moved out of `public/uploads` to `/app/data/uploads` (`UPLOADS_DIR`); existing installs should update their volume mount to `/app/data/uploads`.
- **Documentation and README polish:** updated `.env.example`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/deployment.md`, `docs/backup-restore.md`, `docs/security.md`, and README screenshots (adding an onboarding preview).

## [1.0.0-rc2] - 2026-12-31

Second release candidate for `v1.0.0`, adding guided first-run onboarding, self-hosted password recovery, and everyday workflow polish on top of the Larder interface.

### Added

- **Guided onboarding:** a 3-step first-run flow at `/onboarding` covering household preferences (with a suggested time zone from the browser), optional extra groups and storage spots, and a selectable starter kit of everyday items. The dashboard keeps a dismissible onboarding card until setup is finished, backed by SQLite migration 7 (`onboarding_completed`).
- **Setup and login improvements:** password confirmation and a language selector on `/setup` and `/login`.
- **Password recovery CLI:** self-hosted password reset through `bun run reset-password` (`scripts/reset-password.ts`), with hidden TTY input and confirmation, optional `--username <name>`, non-interactive `--stdin` input, 8–200 character validation, revocation of all sessions for the account, and clearing of the username and `client:direct` lockouts.
- **Daily-comfort workflow upgrades:** optional initial purchase date, expiration date, and unit price when creating items; "Save and add another" on item and purchase forms; error-preserving form submissions; image thumbnail preview and a clear action in photo uploads; Sonner toast confirmations across key actions; 1-click "Copy list" on the shopping list; an "Add to shopping list" shortcut on item detail pages; and localized error (`app/error.tsx`) and loading (`app/loading.tsx`) fallbacks.

### Changed

- **Default HTTP port `7483` and `homestock.localhost`:** switched the default server, Docker, and Compose port from `3000` to `7483` (`http://homestock.localhost:7483`) via `scripts/start-server.cjs`, `scripts/dev-server.cjs`, `Dockerfile`, and `compose.yaml`, added `homestock.localhost` (plus optional `ALLOWED_DEV_ORIGINS`) to `next.config.ts`, and documented local LAN naming (`https://homestock.local`) in `docs/deployment.md`.
- Operator and release documentation updated for `v1.0.0-rc2`, including the new password recovery guide and plain-HTTP cookie behavior.

### Fixed

- The language cookie now respects `COOKIE_SECURE=false` on plain-HTTP home networks, matching the session cookie.
- Consistent validation across item creation, purchases, and shopping confirmations for `minimum <= target`, valid tracking units, and `expiration date >= purchase date`.

## [1.0.0-rc1] - 2026-12-30

First release candidate for `v1.0.0`, introducing the completely rebuilt **Larder** interface with five selectable light/dark color palettes and refreshed README screenshots while keeping all v0.1.0 household workflows, storage, and security intact.

### Added

- **Color palettes:** choose between Larder (default), Mint (the Teal-Sage colors of v0.1.0), Azulejo, Matcha, and Papaya in Settings. Each has a light and a dark theme, applies at once on every open tab, and is remembered on the device.

### Changed

- **New "Larder" interface on every screen:** aubergine, porcelain, and butter palette in light and dark, `Bricolage Grotesque` + `Figtree` fonts, and illustrated containers that fill to the real stock level when an item has no photo.
- **Dashboard:** a headline that says what needs attention, a shelf showing how full each group is, and a calendar strip for what to use soon.
- **Inventory and items:** stock gauges with a restock mark, amounts that change as soon as a button is pressed, and item details edited in a sheet.
- **Shopping list:** one quick-add box for saved items and free-form entries, and visible feedback while an entry is checked off.
- **History and alerts:** history grouped by day, alerts grouped by kind.
- **Navigation:** sidebar on desktop, icon rail on tablets, floating dock on phones, and the number of items to buy next to List.
- **Release docs and screenshots:** refreshed README screenshots for the Larder interface across desktop and mobile light/dark views.

## [0.1.0] - 2026-12-28

First feature-complete, self-hostable release of HomeStock for a single local household, featuring the rebuilt Tailwind CSS v4 + shadcn/ui (Base UI) interface on Next.js 16 (`v1.0.0` awaits real-world validation and final release hardening).

### Added

- **Versioned SQLite migrations (WP1–WP10):** `PRAGMA user_version` runner (`lib/migrations.ts`, schema versions 1–6) with transactional upgrades, upgrade tests, and multi-process startup safety (`lib/db-startup.ts`).
- **Product variants ("Brands & sizes", WP2):** add, edit, archive, and restore brands/sizes per item, preferred brand selection, variant photos, manual barcode field, and inline variant creation during purchases.
- **Batches and audit-safe corrections (WP3):** purchase-level stock rows ("What you have"), metadata editing, exact-amount corrections, mark as finished, discarded/expired disposals, location transfers, grouped operations, compensating undo movements, and non-stock `inventory_events` audit log.
- **Expiration tracking (WP4):** expired and expiring-soon states per batch and item, "Use soon" dashboard section, and first-to-use batch suggestions.
- **Shopping list lifecycle (WP5):** automatic target-gap suggestions alongside manual and free-form items, hide/restore suggestions, quantity overrides, variant/location/date/price confirmation, recently bought undo, category filtering and grouping, text/CSV exports, and print view.
- **Inventory search, filters, sorting, and card summaries (WP6):** rich search (name, brand, product, version, barcode, group, location, notes), URL-persisted filters (group, smaller group, storage spot, status, expiration, missing photo, archived), five sort orders, expandable card summaries, and pagination (`48` items per page).
- **History filters and pagination (WP7):** URL-persisted filters by item, group, change type, and time-zone-aware date range, entry-based pagination (`25` entries per page), responsible user display, and bidirectional links between undone changes and originals.
- **Account and security (WP8):** password change revoking other sessions, active session management, SQLite-backed failed-login throttling, account deletion with export offer, security headers, EXIF/GPS metadata stripping, and CSV formula-injection neutralization (`lib/csv.ts`).
- **Backup, import, and export (WP9):** full local ZIP backup (consistent SQLite snapshot + `public/uploads`), password-confirmed live-safe restore with ZIP32/zip-bomb/path-traversal validation and automatic schema migrations, authenticated CSV exports (inventory, variants, batches, movements, audit events, shopping list), and validated CSV item import with downloadable template.
- **Preferences and in-app notifications (WP10):** household preferences (`/settings/preferences`) for currency, IANA time zone, expiration alert window (`0–365` days), and optional/required correction reasons; locale- and preference-aware date/currency formatting; local in-app notification center (`/notifications`) with responsive Alerts indicator and per-item mute toggles.
- **Installable PWA (WP11):** web app manifest, maskable and Apple touch icons, localized `/offline` fallback, and network-first service worker for offline reading (cleared on sign-out).
- **UI redesign, accessibility, and quality (WP12 + UI overhaul):** rebuilt every screen on Tailwind CSS v4, shadcn/ui (Base UI), Lucide icons, Sonner toasts, and self-hosted `Plus Jakarta Sans` + `Inter` fonts while preserving the light/dark Teal-Sage palette; uniform-height inventory cards with grid/list toggle and filter/batch drawers; compact mobile-first shopping list rows with one-tap confirmation and options sheets; WCAG 2.2 AA accessibility across desktop, tablet, and smartphone (`en` and `pt-BR`), localized 404 page, Next.js 16.5.3 (Turbopack), React 19.3, `better-sqlite3` 13, `sharp` 0.35, ESLint (`eslint-config-next`, `--max-warnings=0`), and 194 automated tests.
- **Deployment and operator docs (WP13):** `Dockerfile`, `compose.yaml`, production deployment and reverse-proxy guide (`docs/deployment.md`), in-app and manual backup/restore guide (`docs/backup-restore.md`), browser compatibility notes, and README screenshots.
