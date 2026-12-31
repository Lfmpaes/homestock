# HomeStock Roadmap

HomeStock is a local-first, self-hosted household inventory manager for individuals and families.

This roadmap outlines what is next, not a promise of dates. For implemented changes, see [CHANGELOG.md](CHANGELOG.md).

## Current Milestone — v1.0 (in release candidate: `v1.0.0-rc3`)

Single-household self-hosted release covering inventory, brands & sizes, batches with audit-safe corrections and undo, expiration tracking, shopping list lifecycle, search/filters, account security, ZIP/CSV backup and restore, preferences, notifications, installable PWA, English and Portuguese (`pt-BR`), the Larder UI with five light/dark color palettes, guided 3-step onboarding, password recovery CLI, authenticated disk-backed uploads, `/api/health`, Docker CI smoke testing, fixed redirect error codes, final documentation polish, and everyday workflow polish.

Remaining before `1.0.0`:

- [ ] Real-world validation of `v1.0.0-rc3` and final release polish.
- [ ] Green CI on the final `1.0.0` release commit.

## After v1.0

### Household workflows

- [ ] Multi-user households with roles (admin, member, viewer) and local authorization boundaries.
- [ ] Shared inventory and shopping lists with activity visibility and shopping-task assignment.

### Faster product entry

- [ ] Camera-based barcode scanning and optional public product database lookup.
- [ ] Reusable product/package templates and repeating previous purchases.

### Waste reduction and insights

- [ ] Consumption, spending, and waste reports.
- [ ] Dynamic restock suggestions based on usage history.
- [ ] Fractional quantity workflows for opened packages where helpful.

### Offline and mobile depth

- [ ] Scoped offline write queue with conflict handling.
- [ ] Focused supermarket shopping mode.
- [ ] In-app photo crop and rotate before saving.

## Long-term direction

Future releases may explore configurable automations, local push notifications, documented local APIs, webhooks, additional languages, and contributor extension points.
