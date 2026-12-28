# UI audit: known gaps

Read from the code, not from rendered screens. Confirm each item in the browser before changing it, and delete items once fixed.

## Shared (highest reach)

| Gap | Where | Rule |
|---|---|---|
| Radial gradient glows on the page background | `app/globals.css`, `body`, `--body-glow-*` | Decoration |
| Blur and translucent surfaces on auth card, sidebar, mobile bars | `app/globals.css`, `backdrop-filter`, `--surface-glass*` | Decoration |
| Pill buttons, filters, and bottom-nav items; 16px cards; 24px auth card | `app/globals.css`, `.btn`, `.card`, `.auth-card`, `.bottom-nav` | Shape |
| Bottom-nav labels at 0.68rem with ellipsis; `pt-BR` may truncate | `app/globals.css`, `.bottom-nav a` | Navigation |
| No route has a `loading.tsx`; check for blank or shifting loads before adding one | `app/*/` | 7, 10 |

## Inventory card (`components/InventoryCard.tsx`)

- A status chip shows even when stock is adequate (rule 6).
- A separate `Details` button plus a title link: the card has one destination, but also a stepper, so keep the stepper separate and make the rest the target (rule 8).
- `✦` and `◌` placeholders are ornament.
- The quantity appears twice: in the stock row and in the stepper.
- The buy chip repeats what the status and `current / target` already say (rule 5).

## Home (`app/dashboard/page.tsx`)

- Four 8rem stat tiles with a decorative circle. `PRD.md` FR-14 requires the numbers, so compact them into one strip instead of removing them.
- "Restock soon" appears as both a stat and a section, with a subtitle that restates it (rule 2).
- Recent changes chips every delta, including normal additions (rule 6).

## Other screens

- Inventory: the item-count subtitle reads as filler ("12 items in your home.").
- Login: eyebrow, title, and subtitle before two fields (rule 2).
- Shopping list: check whether filters show for very short lists (rule 5), and whether the share card's always-open textarea earns its space.
- Settings: card subtitles and counts, and a section title above a single account row (rules 2, 5).
- History: fixed at 100 entries with no filters; covered by WP7 in `docs/agents/v1.md`.

## Suggested order

1. Shared tokens and shapes.
2. Inventory card (used on Home and Inventory).
3. Home.
4. Shopping list.
5. Settings, login, setup.

WP6, WP7, and WP10 add UI; build them to these rules from the start.
