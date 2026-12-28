# UI audit: known gaps

Confirm each item in the browser before changing it, and delete items once fixed.

No open gaps from Pass 2 (2026-12-28).

Pass 1 covered the shared tokens and shapes, the app shell, the inventory card, Home, Shopping list, Settings, Login, and Setup. Pass 1.5 covered Item details, the add forms, Household groups, Storage spots, and the font. Pass 2 checked every screen, including the WP6-WP11 ones, at 390, 768, 1024, and 1640px in both themes and both languages, against these rules and WCAG 2.2 AA.

## Settled in Pass 2

- **No `loading.tsx`.** Next keeps the current page on screen until the next one is ready. Moving between the main pages took under 250ms on a production build with sample data and never showed a frame without its heading. A skeleton would add a flash (rule 10). Check again if a page starts waiting on something slower than SQLite.
- **Page titles.** Every page exports `generateMetadata` with its own title. A title that contains household data must call `requireUser()` first, because metadata renders separately from the page.
- **Headings.** `InventoryCard` and `ShoppingRowCard` take a `heading` level so a page never skips one.
- **Repeated buttons.** Buttons that repeat per row (`Bought`, `Hide`, `Restore`) point to the item name with `aria-describedby`.
- **Selected state.** Tabs and segmented controls mark the selection with a primary border, not only a tint.
- **Phone bars.** `scroll-padding` on `html` keeps focused controls clear of the fixed top bar and bottom nav.
