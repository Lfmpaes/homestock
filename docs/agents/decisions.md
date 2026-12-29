# Decisions Agent Guide

Read this when you need to know whether a project direction is settled, planned, or intentionally undecided.

## Prior Chat Context

The original agent guidance was created without direct access to earlier chats. Stable preferences should be recorded here or in the matching focused guide instead of relying on conversation memory.

## Living Decisions

- Testing framework: not selected yet.
- Lint/format setup: ESLint 9 with `eslint-config-next` (`eslint.config.mjs`, `bun run lint` with `--max-warnings=0`, enforced in CI).
- Multi-user household model: planned, not implemented. Not part of v1.0.
- Barcode scanning: planned, not implemented. v1.0 only stores barcodes as manual text.
- Offline/PWA behavior: v1.0 covers installability and offline reading only (manifest, `public/sw.js`, offline indicator). Offline write queue and conflict handling remain planned, not implemented.
- Advanced expiration workflows: planned, not fully implemented.
- Component library & styling: Tailwind CSS v4 + shadcn/ui (Base UI) + Lucide React + Sonner, with `Bricolage Grotesque` (headings and amounts) and `Figtree` (body) via `next/font/google`, in the "Larder" design. Five selectable light/dark palettes: Larder (default), Original (Teal-Sage), Azulejo, Matcha, and Papaya; see `docs/agents/ui.md`.
- Languages: English and Brazilian Portuguese through `lib/i18n.ts` (see `docs/agents/ui.md`).
- Lint tool: ESLint 9 with `eslint-config-next` (`bun run lint`, zero warnings allowed, enforced in `.github/workflows/ci.yml`).
- Dependencies: small, focused runtime dependencies (for example `fflate` for backup archives) are allowed when clearly justified and listed in the change report. ORMs, UI kits, state managers, and styling frameworks still need explicit approval.
- Commits during v1.0: one Conventional Commit per finished work package, after checks pass. No push without the user asking.
- AI team (T3 Code): Gemini Neon (Google AI Pro, Antigravity, `antigravity`) orchestrates; GPT 6.3 Astra (ChatGPT Plus, `codex`) implements; Claude Opus 5.6 (Claude Pro, `claudeAgent`) owns UI/UX implementation, interface review, and visual improvements; Grok 4.7 (Grok Plus, `cursor`) handles independent review of non-UI diffs and UI second opinions; DeepSeek V4.1 Flash 1214 Free (OpenCode Free, `opencode`) handles bounded docs, exploration, copy, and check-running work. Roster, routing, and protocol live in `docs/agents/orchestration.md`, linked from `AGENTS.md`.

## v1.0 Default Assumptions

v1.0 scope and work order live in `docs/agents/v1.md`. These defaults let agents keep working without blocking. Each one stays open until the user confirms or changes it; when that happens, move it to "Living Decisions" and update the affected work package.

- Scope: v1.0 is single-user. Movements still record `user_id` so that future households don't need a lossy migration.
- History corrections: reversal movements only. Original movements are never edited or deleted. Reversals are not reversible (record the change again), and a reversal reason is optional.
- Non-stock history: product, target, minimum, and batch detail changes go to the `inventory_events` table, not to movement types. Batch location changes only happen through transfers.
- Expired stock: still counts as available stock (PRD §11) and is flagged as expired until the user records consumption, disposal, or correction.
- Shopping lists: one active list. Automatic suggestions are computed from targets and shown alongside manual items; only per-suggestion state (such as hidden) is stored as `source = 'auto'` rows.
- Quantities: whole packages remain the default. WP3 assessed REAL storage: safe for whole numbers; fractional values need rounding at the write boundary (done in `lib/batches.ts`/`lib/inventory.ts`, 3 decimals) but fractional UI and shopping math stay post-v1.0 (see `domain.md`).
- Correction reasons: configurable in `/settings/preferences` (defaults to required for exact-amount corrections; optional notes for finish, thrown away/expired, and undo).
- Expiration alert window: configurable in `/settings/preferences` (`0–365` days, defaults to `7` days).
- Expiration day & time zone: stock is still good on its expiration date and counts as expired from the next day, in the configured household time zone (server time zone when set to Automatic).
- Currency on prices: new purchases, shopping confirmations, CSV imports, and batch edits record the active resolved currency on `inventory_batches.currency`. Legacy pre-WP10 batches with `currency = NULL` format using the active household preference currency (or locale default `BRL`/`USD` when set to Automatic).
- Notifications: local in-app alerts only (no push). Each alert condition (`expired`, `expiring_soon`, `out_of_stock`, `low`) appears in urgency order; items with `notifications_enabled = 0` are excluded from `/notifications` and the header/sidebar badge while keeping factual status on inventory cards and item pages.
- Use-first suggestion: never points at expired stock and appears only when there are at least two purchases in stock.
- Images: one image per item type and one per variant. Batches have no images.
- Targets: per item type only, with no brand-specific targets.
