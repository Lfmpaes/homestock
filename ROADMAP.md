# HomeStock Roadmap

HomeStock aims to be a privacy-first, self-hosted household inventory manager for individuals and families.

This roadmap describes the project direction, not a promise of dates. Priorities may change with maintainer capacity, technical constraints, and community feedback. The [feature checklist](CHECKLIST.md) remains the source of truth for the current implementation state.

## Principles

- Local-first data ownership
- Self-hosting without required cloud services
- Low-friction stock and shopping workflows
- Mobile-friendly and accessible interfaces
- Portable data and readable implementation
- Small, focused changes that are easy to contribute

## v0.1 — Reliable single-user release

**Goal:** Make the current MVP dependable for daily household use.

- [x] Add item detail and edit workflows.
- [x] Complete product-variant management, including preferred variants.
- [x] Add batch detail and correction workflows with audit-safe movements.
- [x] Improve shopping-list editing, removal, and completion for manual items.
- [x] Add history filters and richer export options.
- [x] Add expiration views and expired-item states (expired and "expires soon" indicators, dashboard "Use soon" section, and first-to-use purchase suggestions).
- [x] Add expiration filters and sorting.
- [x] Add password change, account deletion, and session-management flows.
- [x] Add focused automated coverage for authentication, inventory math, shopping lists, uploads, and exports.
- [x] Document backup, restore, migrations, and production deployment.
- [x] Add screenshots and a first versioned release.

## v1.0 — First stable release

**Goal:** A stable, self-hostable single-user release that meets the PRD MVP acceptance criteria and can be upgraded in place without data loss. Includes everything in v0.1, plus:

- [x] Versioned database migrations and responsible-user tracking on movements.
- [x] Batch-level expiration states and a dashboard expiration section.
- [x] Configurable alert window.
- [x] Full shopping-list lifecycle with variant-aware confirmation, category grouping, and text/CSV/print export.
- [x] Inventory search, filters, and sorting by brand, barcode, location, status, and expiration.
- [x] Session revocation and failed-login protection (password change, session list, lockout, account deletion, CSV formula protection).
- [x] Full backup/restore, CSV import, and exports for variants, batches, movements, and shopping list.
- [x] Currency, time zone, and alert preferences, plus in-app low-stock and expiration indicators.
- [x] Installable PWA with offline reading.
- [x] English and Brazilian Portuguese interface.
- [x] Accessibility review (WCAG 2.2 AA), responsive verification, and broad automated coverage.
- [ ] Docker/compose deployment, operator docs, changelog, UI design sign-off, and a `1.0.0` release (currently at `1.0.0-rc1`).

The detailed work packages, order, and progress live in [docs/agents/v1.md](docs/agents/v1.md).

## After v1.0

These milestones keep their original intent but are scheduled after the first stable release.

### Household workflows

**Goal:** Support shared inventory while preserving local ownership.

- [ ] Introduce household membership and local user authorization.
- [ ] Add roles and permissions appropriate for a household.
- [ ] Share inventory and shopping lists between members.
- [ ] Add activity visibility and shopping-task assignment.

### Faster product entry

**Goal:** Reduce repetitive manual entry.

- [ ] Add camera-based barcode scanning.
- [ ] Add reusable product and package templates.
- [ ] Add recent and frequently used item suggestions, and repeat previous purchases.
- [ ] Evaluate an opt-in public product database integration.

### Waste reduction and insights

**Goal:** Help households use products before they expire and understand consumption.

- [ ] Add waste and consumption reports.
- [ ] Add restocking recommendations based on targets and usage history.
- [ ] Support fractional quantities for opened packages, if needed.

### Offline and mobile depth

**Goal:** Make HomeStock practical while shopping and moving around the home.

- [ ] Support a carefully scoped offline write queue with conflict handling.
- [ ] Add a focused shopping mode.
- [ ] Polish camera and mobile upload workflows, including crop and rotate.

## Long-term direction

Future releases may explore configurable automations, local notifications, documented APIs, webhooks, consumption analytics, import/restore packs, additional languages, and contributor-facing extension points. These remain exploratory until the earlier milestones are stable.

## Contributing

Useful contributions include bug fixes, tests, accessibility improvements, responsive UI polish, documentation, deployment tooling, and focused inventory or shopping-list workflow improvements. For larger changes, open an issue first so scope and fit can be discussed.
