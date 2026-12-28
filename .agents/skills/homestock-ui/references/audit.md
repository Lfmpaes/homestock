# UI audit: known gaps

Confirm each item in the browser before changing it, and delete items once fixed.

Pass 1 covered the shared tokens and shapes, the app shell, the inventory card, Home, Shopping list, Settings, Login, and Setup. Pass 1.5 covered Item details, the add forms, Household groups, Storage spots, and the font. WP6 and WP7 were built and reviewed against these rules.

## Shared

| Gap | Where | Rule |
|---|---|---|
| No route has a `loading.tsx`; check for blank or shifting loads before adding one | `app/*/` | 7, 10 |

WP9 and WP10 add UI; build them to these rules from the start, then run Pass 2 across all screens and viewports.
