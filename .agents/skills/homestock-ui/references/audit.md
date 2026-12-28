# UI audit: known gaps

Confirm each item in the browser before changing it, and delete items once fixed.

Pass 1 covered the shared tokens and shapes, the app shell, the inventory card, Home, Shopping list, Settings, Login, and Setup. Pass 1.5 covered Item details, the add forms, Household groups, Storage spots, and the font.

## Shared

| Gap | Where | Rule |
|---|---|---|
| No route has a `loading.tsx`; check for blank or shifting loads before adding one | `app/*/` | 7, 10 |

## Other screens

- Inventory: the item-count subtitle reads as filler ("12 items in your home."). WP6 owns the filter bar.

WP6, WP7, and WP10 add UI; build them to these rules from the start.
