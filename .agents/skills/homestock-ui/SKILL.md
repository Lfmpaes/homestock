---
name: homestock-ui
description: Use when changing or reviewing HomeStock UI. Unslop rules and checks.
version: 1.0.0
---

# HomeStock UI

The rules for improving and reviewing any HomeStock screen, component, style, or UI copy.

**Surface posture:** an operational tool used in the kitchen, the laundry room, and the supermarket, mostly on a phone. Optimize for recognizing state and acting on it, not for presentation.

## Precedence

1. The user's feedback on a rendered screen.
2. This skill.
3. `docs/agents/ui.md` (copy vocabulary, PWA, languages, shopping list behavior).
4. `design/DESIGN.md` and `design/*/code.html` (brand and palette reference, older than the rules below).

Where this skill and the mockups disagree, follow this skill. Do not copy a mockup's decoration back into the app.

`PRD.md` decides what information a screen must offer. These rules decide how it looks, so never drop a required field or metric to satisfy a removal pass; compact it or ask.

## Unslop rules

From @gkurttech, "How to unslop your UI, part 1".

1. **No colored left borders** or accent stripes on cards and rows.
2. **Delete extra text.** Remove subtitles, helper lines, and footnotes that restate the title, label, or button. Keep text that prevents a mistake (undo, delete, archive, expired stock).
3. **Never nest modals.** One at most; solve sub-tasks inline.
4. **Write plain copy.** Name the thing, not the feeling.
5. **Critique it, then delete more.** After it works, do a second removal pass: greetings, stat tiles, filter chips on short lists, per-row metadata nobody uses.
6. **Badges are for exceptions.** Chip only what needs attention (`Low`, `Out of stock`, `Expired`, `Expiring soon`). Adequate stock stays plain text or nothing.
7. **No layout shift.** Reserve space for images, fonts, and async content.
8. **Full row clickable** when it has one destination: a real link, hover and focus feedback, a chevron, no small `Details` or `View` button. Rows with several actions keep separate controls.
9. **Study real apps** before inventing a layout: compare how shipping grocery, pantry, and list apps solve that screen and adopt the shared pattern.
10. **One skeleton**, matching the final layout. Never chain skeletons or flash an empty state while loading.

## Other decoration to remove

- Background gradients and glows, including decorative circles on cards.
- Glassmorphism (`backdrop-filter`, translucent panels). Use opaque surfaces and borders.
- Icon or glyph ornament that encodes nothing. One icon set; inline SVG, matching stroke width.
- Equal-weight tile grids where nothing is prioritized.
- Hero blocks, "overview" metrics, timestamps, and aggregates that change no decision.
- Motion that does not communicate state. Honor `prefers-reduced-motion`.

## Layout and shape

- Compact, not cramped: small deliberate gaps, compact headers, titles close to the content they name.
- One accent for interactive controls. Keep teal/sage primary; amber (food) and cyan (cleaning) only where the category is real information. Semantic red and amber mean stock or expiration state.
- Slightly squared: about 8px radius for controls and inner surfaces, 12px for outer panels. No pill buttons, filters, or nav items. Pills remain acceptable for status chips and progress tracks.
- Depth comes from surface tone and a 1px border; shadows only on floating elements.
- Do not nest cards. Do not use a card just to hold a sentence.
- Prefer container queries to viewport breakpoints for card grids.
- On phones use one clean column; hide low-value metadata before truncating a name or action.
- Every primary destination stays visible in the bottom nav, without horizontal scrolling.
- Touch targets are about 44px, with clearance from edges and dividers.
- Center a table heading over its own column.
- Prefer inline or progressive disclosure to a modal.

## Copy, language, and formatting

- `docs/agents/ui.md` owns vocabulary and i18n. Every string goes in `lib/i18n.ts` in `en` and `pt-BR`; remove keys that a removal pass leaves unused.
- The default language is English. Regional formatting never translates the UI.
- In `pt-BR`, show civil dates as `DD/MM/YYYY` and money as BRL. Format date-only values from their parts, not through a midnight timestamp.
- Keep native `input[type="date"]` unless it fails real entry on a phone.

## States and accessibility

- Cover hover, `focus-visible`, active, disabled, loading, error, success, empty, and long-text states that apply.
- Text contrast at least 4.5:1 (3:1 for large text), in light and dark.
- State is never carried by color alone.
- Everything works by keyboard, with real links and buttons and accessible names on icon-only controls.
- Use a fixed rem type scale with a tight ratio; prose at most 75ch.

## Stack limits

Global CSS in `app/globals.css`, server components, plain form submissions. No UI kit, styling framework, or icon library without the user's approval. Use CSS variables, and change both themes together.

## Workflow

1. Read `docs/agents/ui.md`, the target page and components, and their CSS.
2. Screenshot the current screen at 390×844 and 1640×1024 with realistic data (`bun run seed:sample` on a throwaway `DATABASE_PATH`).
3. **Diagnose before editing:** list which rules fail on that screen. For an open-ended "improve the UI", show the list and proposed order first.
4. Fix composition and hierarchy first, then removal, then color, type, and spacing. Recoloring does not fix a wrong layout.
5. One screen or one shared pattern per change. A shared class (`.card`, `.btn`, `.chip`) affects every page, so check them all.
6. Run `bun run typecheck`, `bun run test`, `bun run build`; follow `docs/agents/verification.md`.
7. Screenshot again in both viewports, light and dark, `en` and `pt-BR`. Do the second removal pass (rule 5).

Known gaps to start from are in `references/audit.md`.

## Done checklist

- [ ] Every visible element helps identify state or act.
- [ ] No unslop rule or decoration item fails on the changed screens.
- [ ] `document.documentElement.scrollWidth === innerWidth` at 390px.
- [ ] Touch targets, focus, contrast, and keyboard paths checked.
- [ ] Both themes and both languages checked.
- [ ] Before and after screenshots reviewed.

## Keeping it current

When the user gives lasting visual feedback, update the matching rule here instead of adding a contradicting one.
