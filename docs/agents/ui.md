# UI Agent Guide

Read this when touching UI, layout, styling, theme behavior, responsive behavior, or user-facing copy.

HomeStock's look is called **Larder**: aubergine ink on cool porcelain, with butter yellow as the light inside the cupboard. Dark mode flips the pair (butter on an aubergine room). It is built on **Tailwind CSS v4**, **shadcn/ui (Base UI)** in `components/ui/`, **Lucide React** icons, **Sonner** toasts, and **`Bricolage Grotesque` + `Figtree`** via `next/font/google` (self-hosted at build time).

Active UI engineering skills live in `.agents/skills/` (and symlinked in `.claude/skills/`): `impeccable`, `make-interfaces-feel-better`, and `web-design-guidelines`.

## Visual Language

- **Vessels are the signature.** `components/Vessel.tsx` draws a jar, bottle, carton, and so on, filled to the real stock level. `components/category-look.ts` picks the shape, icon, and pigment for a group. Use a vessel wherever an item has no photo, and never fill one with a made-up level.
- **Pigments** (`--beet`, `--paprika`, `--turmeric`, `--pistachio`, `--mint`, `--blueberry`, `--oat`, `--cocoa`) tell groups apart. They color shapes and washes only, never text. Set `--pigment` and use `bg-pigment-wash`.
- **Stock levels** use `--level-ok`, `--level-low`, and `--level-out` through `components/StockGauge.tsx`: one pip per unit up to 12, a bar above that, and a notch at the restock point.
- **Butter** (`panel`, `highlight`) marks one thing per screen: the dashboard hero, the batch to use first, the selected tab in dark mode. Do not use it as general decoration.
- **Figures** are condensed and heavy, like shelf-edge labels. Use the `figures` utility for amounts; it already sets `tabular-nums`.
- **Corners:** 22px cards (`rounded-2xl`), 28px heroes (`rounded-3xl`), 14px insets (`rounded-inset`), 12px controls (`rounded-lg`).
- **Motion** is short (`150–300ms`) and shows a change: levels rise, amounts roll, checked rows strike through. Amounts update at once through `useFormStatus().data` while the plain server action runs, so forms still work without JavaScript.

## Color Palettes

- People choose one of five palettes in Settings, each with a light and a dark theme: **Larder** (default), **Mint** (the first Teal-Sage look), **Azulejo** (cobalt and lemon), **Matcha** (green tea and olive), and **Papaya** (papaya and espresso). The names above for colors, such as "butter", describe Larder; the token does the same job in every palette.
- All colors live in `app/palettes.css`. Its header explains how to add a palette. Never put a color literal or a `dark:` color in a component; add a token to every palette instead.
- `data-palette` and `data-theme` on `<html>` are set only by the script in `lib/appearance.ts`. It runs before the first paint and also handles other tabs, system changes, and the browser's `theme-color`. To change the look from code, dispatch its `appearanceEvent`, as `components/ThemeSettings.tsx` does.
- Previews wrap an element in `data-palette` or `data-theme` and use the normal tokens, so they never copy colors.
- Use `panel-surface` for the hero panel. It gives vessels, buttons, and focus rings inside it colors that work on that panel, which is dark or vivid in some palettes.
- Text on `level-*` colors uses `on-level`. Text needs 4.5:1 and outlines 3:1 in all ten combinations.

## Component Notes

- Style with Tailwind utilities and `components/ui/*`. `app/globals.css` only holds token aliases, element defaults, and the offline, reduced-motion, and print rules; do not add component classes there.
- `Bricolage_Grotesque` and `Figtree` in `app/layout.tsx` are variable fonts; keep their `weight` arrays omitted so the font loader always fetches valid font URLs.
- `Button` defaults to `type="button"` (pass `type="submit"` in forms); use `buttonVariants()` on `<Link>` for link-styled buttons. `DialogContent` and `SheetContent` require a translated `closeLabel`.
- Build tabs, popovers, sheets, and collapsibles that are on the page at load as one `"use client"` component taking translated strings and `children` (see `components/UseSoonRibbon.tsx`, `components/InventoryBatchPopover.tsx`). Composing their parts directly in a server component causes occasional hydration failures (React error 418) on slow loads.
- Put forms in a sheet with `components/FormSheet.tsx` (optional tabs) and submit them with `components/SubmitButton.tsx`, which shows the pending state and closes the sheet once the action finishes. Build fields from `components/FormField.tsx` and photo inputs from `components/FileUploadField.tsx`.
- Add forms (`ItemForm`, `PurchaseForm`) use `components/AddAnotherForm.tsx`: errors come back through `useActionState` without emptying the fields, and "Save and add another" starts the form over by changing its key.
- Confirm results with a Sonner toast. After a redirect, the page maps a known `?notice=` code to `t.toasts` copy and passes it to `components/NoticeToast.tsx`; an entry that leaves the page when saved uses `components/ToastForm.tsx`. Errors stay inline in an `Alert`.
- Use `components/ChoiceCard.tsx` for large checkbox cards, as in `/onboarding`.
- `components/AppFrame.tsx` is the navigation without data. `AppShell` adds the counts, and `app/loading.tsx` shows it between pages, so keep household data out of it.
- Pages use `mx-auto w-full space-y-6` inside `<AppShell>` with a `max-w-*` that fits the content (`max-w-7xl` for grids, `max-w-3xl` or less for forms and settings), and `components/HeaderAction.tsx` for header links that turn into 44px icon buttons below 1024px.
- Use `components/SegmentedControl.tsx` for a small set of radio choices, `components/SectionCollapsible.tsx` for content that starts closed (`tone="danger"` for destructive forms), and `components/InventoryFilterSheet.tsx` for filter drawers (inventory and history).
- The inventory grid/list choice is a per-device cookie (`lib/inventory-layout.ts`), so the server renders the right layout without a shift.
- Start pages with `components/PageHeader.tsx`, show empty lists with `components/EmptyState.tsx`, and page long lists with `components/Pagination.tsx`.
- Container query upper bounds are written `@max-2xl:` in Tailwind v4. `max-@2xl:` silently generates nothing.

## Anti-Slop Guardrails (Hard Rules)

- Never use purple/indigo gradients, decorative glows, gratuitous glassmorphism, or background blobs.
- Never ship uneven card heights in the same grid row; reserve consistent structure/slots and anchor footers (`mt-auto`).
- Never use raw browser `<details>/<summary>` triangles in main product UI; use `Collapsible`, `Popover`, `Sheet`, or `Dialog` primitives from `components/ui/`.
- Never invent hardcoded colors outside the palette tokens in `app/palettes.css` (light and dark must always stay in sync).
- Always use `tabular-nums` on quantities, counts, deltas, prices, and dates, and `text-wrap: balance` on headings.
- Apply concentric border radii on nested containers (`outerRadius = innerRadius + padding`), optical alignment on icon+text controls, and fast `ease-out` micro-interactions (`150–220ms`, GPU-only `transform`/`opacity`, respecting `prefers-reduced-motion`).
- Keep touch targets at least `44×44px` on mobile, WCAG AA contrast (`≥ 4.5:1`), full keyboard support, and zero horizontal overflow (`scrollWidth <= innerWidth` at `390px`).
- Never duplicate CSS/component variants, add decorative overlines/eyebrows above every title, spam icons/emojis, or hardcode copy outside `lib/i18n.ts` (`en` and `pt-BR`).

## Design Preferences

- Calm, practical, household-oriented interface.
- Aubergine and butter carry the brand; category pigments carry the variety.
- Modern, efficient feel with opaque surfaces and restrained depth.
- Mobile experience matters; kitchen, pantry, bathroom, and laundry-room workflows should be quick on a phone.
- Keep dense information scannable rather than decorative.
- Use clear hierarchy, compact spacing, and strong labels for inventory data.
- Cards are appropriate for individual inventory items, forms, and compact panels.
- Use `StockGauge` for stock state, and status chips only for states that need attention.
- Keep touch targets comfortable, especially quantity steppers and primary actions.
- Keep top-level app page headers compact. Prefer a single clear title, and only add eyebrow/subtitle copy when it adds useful context.
- When header actions would wrap awkwardly on narrower widths, prefer icon-only controls with accessible labels over stacked text buttons.
- On mobile, keep top-level page titles and primary header actions aligned compactly; one row is preferred when actions are icon-only.
- Mobile bottom navigation should expose all primary app destinations, including Settings.
- Avoid browser-default file input presentation in product UI. Wrap uploads in a custom-styled control that matches the rest of the interface.
- Make filter and segmented controls resilient to narrower widths and longer labels. Avoid one-off inline sizing that forces awkward wrapping or text overflow.
- Inventory filters should have a deliberate mobile layout: search first, compact icon actions, and category segmented controls on a stable row.
- Use client components for truly client-side UI preferences or interactions, such as per-device theme selection. Keep those preferences local when they are not account or household data.

## PWA and Offline

- The app icon source is `public/homestock-icon.svg` (matching `components/BrandMark.tsx`: aubergine `#3D1837` cupboard glyph on a butter `#FBE28A` tile) and is used by Next metadata, README, and `/offline`. Regenerate `public/icons/*` with `bun run icons:pwa` whenever it changes.
- The manifest lives in `app/manifest.ts`; theme colors there and in the `viewport` export of `app/layout.tsx` mirror Larder's `--background` in `app/palettes.css`. Update them together if it changes.
- `public/sw.js` is plain JavaScript and is registered only in production builds by `components/ServiceWorkerRegister.tsx`. Bump its `VERSION` when its caching rules change.
- It uses two caches: a static cache (offline page, icons, hashed `/_next/static` assets) and a private pages cache (app pages and uploaded photos) named `homestock-pages-*`. Anything that shows household data belongs in the private pages cache so `clearOfflinePageCaches()` (`lib/offline.ts`) removes it on sign-out.
- App pages and `/uploads/` photos are network-first, with the saved copy used only when the network fails, times out, or the server answers `5xx`. Photo requests skip the browser's HTTP cache (`no-store`) so the session is really checked, and a `401` or `403` clears the whole pages cache.
- Never cache POSTs or server actions, `/api/`, `/login`, `/setup`, `/onboarding`, or redirect responses. Because of `app/loading.tsx`, redirects, missing pages, and errors all arrive as `200`, so `public/sw.js` reads the HTML to tell them apart before saving; never give a real page a `noindex` robots tag. When adding a new top-level app route for reading, add its path prefix to `APP_PAGE_PREFIXES` in `public/sw.js` to make it readable offline.
- `components/OfflineStatus.tsx` shows the polite `role="status"` offline banner and blocks POST form submits while offline (GET search and filter forms keep working). There is no offline write queue in v1.0.
- The offline fallback page is the `/offline` route handler. It carries every locale and picks one on the device, so new copy for it goes in `lib/i18n.ts` under `offline`. It inlines `app/palettes.css`; bump `VERSION` in `public/sw.js` when that file changes, so devices fetch the page again.

## UI Copy

- Use plain household language.
- Keep implementation details out of normal product screens. Avoid terms like "SQLite", "database", "uploads", "self-hosted", "local", "variant", "batch", "movement", "target quantity", and "manual" unless the screen is explicitly technical or administrative.
- Prefer household wording over inventory-system wording. For example: "Preferences" over "Configuration", "Recent changes" over "Recent movement", "Keep on hand" over "Target quantity", "Restock soon" over "Below target", and "Saved item" over "Tracked item".
- Prefer action labels like "Add item", "Add purchase", "Save item", and "Sign out".
- Keep page subtitles useful and short.
- Preserve the product tone: calm, practical, direct.
- Settings should feel like everyday product preferences, not an admin console, unless the task specifically asks for an admin surface.
- Translate stored technical values at the display boundary instead of showing raw internal strings to users.
- Product variants are "Brands & sizes" (section and stat), and one entry is a "brand or version" (`pt-BR`: "Marcas e tamanhos" and "marca ou versão"). The version field is "Flavor, scent, or version"; the preferred one is "Usually buy" / "Set as usual" (`pt-BR`: "Compra habitual"). Use these terms consistently; do not show "variant" to users.
- Batches are "What you have" (`pt-BR`: "O que você tem"); a stock change is shown as a household action: "Corrected amount", "Finished", "Thrown away", "Expired", "Moved", and a reversal as "Undone" with an "Undo" button. Do not show "batch", "movement", or "reversal" to users.

## Shopping list

- The list is used in the supermarket on a phone: rows stay compact (about 80–96px) and the button on the left checks an entry off in one tap with the suggested amount and usual brand ("Bought", or "Done" for free-form entries). Brand, spot, dates, price, amount changes, hiding, and removing sit in the row's options sheet. Secondary sections (hidden suggestions, recently bought, share) are closed `SectionCollapsible` cards.
- Every form carries a hidden `view` field so an error redirect keeps the category filter and grouping.
- Free-form entries are named by their note. Copy: "Hidden suggestions", "Recently bought", "Put back on list", "Change amount".

## Languages

- The UI supports English (`en`) and Brazilian Portuguese (`pt-BR`). All user-facing copy lives in `lib/i18n.ts`; do not hard-code UI text in pages or components.
- When adding copy, add the key to both dictionaries. The `pt-BR` dictionary is typed against `en`, so a missing key fails `bun run typecheck`.
- Server components get strings with `const { t, text } = await getTranslator()` from `lib/locale.ts`. Client components receive already-translated labels as props.
- Language is a per-device preference stored in the `homestock_locale` cookie (set from Settings via `setLocaleAction`). Without a cookie, the browser's `Accept-Language` decides.
- Action errors, stored movement reasons, and default seeded groups/storage spots stay in English in code and the database; translate them at display time with `text(...)`, and add new English messages to the `text` map in the `pt-BR` dictionary.
