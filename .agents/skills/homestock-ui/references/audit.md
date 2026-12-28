# UI audit: known gaps

Confirm each item in the browser before changing it, and delete items once fixed.

Pass 1 covered the shared tokens and shapes, the app shell, the inventory card, Home, Shopping list, Settings, Login, and Setup.

## Shared

| Gap | Where | Rule |
|---|---|---|
| Inter loads from Google Fonts at runtime: a third-party request in a local-first app, and text can shift when it arrives | `app/globals.css`, `@import` | 7 |
| No route has a `loading.tsx`; check for blank or shifting loads before adding one | `app/*/` | 7, 10 |

## Item details (`components/ItemDetails.tsx`, `components/ProductVariants.tsx`)

- `✦` and `◌` placeholders are ornament.
- A status chip shows even when stock is adequate or has no target, and "Usually buy" is a green chip (rule 6).
- Four nested stat tiles, a second heading that repeats the page title, and subtitles that restate their section (rule 2).

## Other screens

- Inventory: the item-count subtitle reads as filler ("12 items in your home."). WP6 owns the filter bar.
- History: chips every delta, including normal changes (rule 6), and is fixed at 100 entries with no filters; covered by WP7 in `docs/agents/v1.md`.
- Forms: the "Add to list", "Add item", and "Add purchase" subtitles restate their titles (`components/Forms.tsx`).
- Household groups and storage spots: subtitles restate the titles, and every row shows an open edit form inside a nested card (`components/SettingsManagement.tsx`).

WP6, WP7, and WP10 add UI; build them to these rules from the start.
