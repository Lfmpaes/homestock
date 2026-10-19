# Decisions Agent Guide

Read this when you need to know whether a project direction is settled, planned, or intentionally undecided.

## Prior Chat Context

The original agent guidance was created without direct access to earlier chats. Stable preferences should be recorded here or in the matching focused guide instead of relying on conversation memory.

## Living Decisions

- Testing framework: not selected yet.
- Lint/format setup: not settled yet.
- Multi-user household model: planned, not implemented. Not part of v1.0.
- Barcode scanning: planned, not implemented. v1.0 only stores barcodes as manual text.
- Offline/PWA behavior: v1.0 covers installability and offline reading only (manifest, `public/sw.js`, offline indicator). Offline write queue and conflict handling remain planned, not implemented.
- Advanced expiration workflows: planned, not fully implemented.
- Component library: none selected; current UI is custom React plus global CSS.
- Languages: English and Brazilian Portuguese through `lib/i18n.ts` (see `docs/agents/ui.md`).
- Lint tool: ESLint with `eslint-config-next` was approved for adoption in v1.0 WP12. Until WP12 lands, there is still no lint script.
- Dependencies: small, focused runtime dependencies (for example `fflate` for backup archives) are allowed when clearly justified and listed in the change report. ORMs, UI kits, state managers, and styling frameworks still need explicit approval.
- Commits during v1.0: one Conventional Commit per finished work package, after checks pass. No push without the user asking.

## v1.0 Default Assumptions

v1.0 scope and work order live in `docs/agents/v1.md`. These defaults let agents keep working without blocking. Each one stays open until the user confirms or changes it; when that happens, move it to "Living Decisions" and update the affected work package.

- Scope: v1.0 is single-user. Movements still record `user_id` so that future households don't need a lossy migration.
- History corrections: reversal movements only. Original movements are never edited or deleted.
- Expired stock: still counts as available stock (PRD §11) and is flagged as expired until the user records consumption, disposal, or correction.
- Shopping lists: one active list. Automatic suggestions are computed from targets and shown alongside manual items; only per-suggestion state (such as hidden) is stored as `source = 'auto'` rows.
- Quantities: whole packages remain the default. Fractional quantities for weight and volume units are post-v1.0 unless WP3 shows they are already safe.
- Correction reasons: required for manual corrections until WP10 adds the preference.
- Expiration alert window: 7 days until WP10 adds the preference.
- Images: one image per item type and one per variant. Batches have no images.
- Targets: per item type only, with no brand-specific targets.
