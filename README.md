<p align="center">
  <img src="./public/homestock-icon.svg" alt="HomeStock icon" width="84" />
</p>

# HomeStock

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149eca?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-local-003b57?style=for-the-badge&logo=sqlite&logoColor=white)
![Status](https://img.shields.io/badge/status-MVP%20in%20development-f59e0b?style=for-the-badge)
![License](https://img.shields.io/badge/license-GPLv3-2f855a?style=for-the-badge)

HomeStock is a local-first household inventory manager for keeping track of groceries, pantry staples, cleaning products, and other everyday consumables. It helps answer the practical questions that usually get solved by memory, sticky notes, or opening every cabinet:

- What do we already have at home?
- What is running low?
- Which products should go on the shopping list?
- When did stock change, and by how much?
- Where are common household items stored?

The current app is a self-hosted, single-user MVP built with Next.js App Router and SQLite. It runs locally, stores data in a local database, and keeps uploaded item images on disk.

## Project Goals

HomeStock is designed around a simple idea: household inventory should be fast enough to update in the moment and clear enough to trust while shopping.

The product goals are:

- **Reduce duplicate purchases** by making current stock visible.
- **Prevent surprise shortages** with target quantities and low-stock states.
- **Support real household products** through item types, brands, package sizes, and batches.
- **Make shopping lists automatic** by comparing current stock with desired stock.
- **Keep data local and portable** for users who prefer self-hosted tools.
- **Provide a strong mobile experience** for quick updates in kitchens, pantries, bathrooms, and laundry rooms.
- **Create a foundation for future automation** such as barcode scanning, richer expiration tracking, and shared households.

## Current Development Status

HomeStock is currently in **MVP development**. The core local inventory workflow is implemented, while collaboration, advanced settings, and automation features remain planned.

| Area | Status | Notes |
| --- | --- | --- |
| Local SQLite persistence | Implemented | Database is created automatically under `data/homestock.db` by default. |
| First-user setup | Implemented | The first visit creates the local account. |
| Username/password login | Implemented | Uses local session cookies and `scrypt` password hashing. |
| Dashboard | Implemented | Shows stock totals, low-stock attention items, and recent movement. |
| Inventory management | Implemented | Create item types, variants, quantities, targets, minimums, locations, notes, and images. |
| Quantity adjustments | Implemented | Quick add/consume actions write movement history. |
| Purchases | Implemented | Purchase entries create inventory batches and movement records. |
| Shopping list | Implemented | Combines automatic target-based suggestions with manual items. |
| Movement history | Implemented | Displays recent stock changes as an audit trail. |
| CSV export | Implemented | Inventory export available from settings. |
| Local image uploads | Implemented | Images are validated, resized, converted to WebP, and stored in `public/uploads`. |
| Multi-household sharing | Planned | Described in the PRD, not yet implemented. |
| Barcode scanning | Planned | Future workflow for faster product registration. |
| Password recovery | Planned | Not included in the local single-user MVP. |
| Offline/PWA polish | Planned | App is responsive, but advanced offline behavior is not complete. |

## Features

### Inventory Tracking

- Register household item types such as milk, pasta, dishwashing liquid, laundry detergent, or sponges.
- Organize items by default categories for **Food** and **Cleaning**.
- Track product variants with brand, commercial name, package size, and package unit.
- Store default locations such as pantry, refrigerator, laundry room, and bathroom cabinet.
- Attach item photos through local upload.

### Stock Intelligence

- Set target quantities for each item type.
- Set minimum quantities for urgent low-stock states.
- View stock status at a glance:
  - `adequate`
  - `below_target`
  - `low`
  - `out_of_stock`
  - `not_configured`
- Generate suggested shopping quantities from `target quantity - current quantity`.

### Shopping List

- Automatically suggests items that are below target.
- Add manual shopping list entries.
- Copy the list as plain text.
- Confirm purchased items and move them directly into inventory.
- Hide automatic suggestions when they are not relevant.

### Movement History

- Every stock-changing action writes an immutable movement record.
- History includes item name, product, movement type, delta, before/after quantities, reason, and timestamp.
- Useful for understanding consumption patterns and debugging inventory mismatches.

### Local-First Storage

- SQLite database stored locally.
- Uploaded images stored locally.
- No external account provider or cloud database required.
- Basic CSV export for inventory snapshots.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 App Router |
| UI | React 19, CSS modules/global CSS |
| Language | TypeScript |
| Database | SQLite via `better-sqlite3` |
| Auth | Local username/password, signed session cookie |
| Images | `sharp` for resize/compression/WebP conversion |
| Runtime | Node.js |

## Repository Structure

```text
.
├── app/                    # Next.js App Router pages and API routes
│   ├── api/export/         # CSV export endpoint
│   ├── dashboard/          # Home dashboard
│   ├── history/            # Inventory movement history
│   ├── inventory/          # Inventory management
│   ├── login/              # Login screen
│   ├── settings/           # Account/export settings
│   ├── setup/              # First-user setup
│   └── shopping-list/      # Shopping list workflow
├── components/             # App shell, forms, and inventory cards
├── lib/                    # Auth, database, actions, uploads
├── design/                 # Design direction and generated reference screens
├── PLAN.md                 # MVP implementation plan
├── PRD-EN.md               # Product requirements in English
└── package.json
```

## Getting Started

### Prerequisites

- Node.js 20 or newer recommended
- npm

### Installation

```bash
npm install
```

### Run Locally

```bash
npm run dev
```

Open the local Next.js URL printed by the dev server, usually:

```text
http://localhost:3000
```

On first launch, HomeStock redirects to `/setup` so you can create the first local user.

### Build

```bash
npm run build
npm run start
```

### Lint

```bash
npm run lint
```

> Note: the current `package.json` includes a `next lint` script. Depending on the installed Next.js version and local configuration, lint setup may need to be updated before this command is usable.

## Configuration

HomeStock works without environment variables. By default, the SQLite database is created at:

```text
data/homestock.db
```

You can override the database path with:

```bash
DATABASE_PATH=./data/custom.db npm run dev
```

Uploaded images are stored under:

```text
public/uploads
```

## Data Model

The MVP database includes:

- `users`
- `sessions`
- `categories`
- `storage_locations`
- `item_types`
- `product_variants`
- `inventory_batches`
- `inventory_movements`
- `shopping_list_items`

The schema is created automatically at app startup. Default categories and locations are seeded when the category table is empty.

## Design Direction

HomeStock follows the **Organized Living** design language documented in [`design/DESIGN.md`](design/DESIGN.md).

The visual direction is calm, practical, and household-oriented:

- Teal/sage primary colors for dependability and cleanliness.
- Amber accents for pantry and grocery contexts.
- Cyan accents for cleaning and maintenance contexts.
- Rounded cards, soft borders, and low-contrast shadows.
- Responsive layouts with desktop navigation and mobile-friendly controls.

The goal is a product that feels closer to a quiet home operations tool than a task list.

## Roadmap

Planned next steps include:

- Editable categories, subcategories, and storage locations.
- Product variant management beyond the initial variant created with an item.
- Rich item detail pages with batch-level editing.
- Expiration-date views and alerts.
- Better history filtering by item, category, movement type, and date range.
- CSV import and richer export options.
- Household sharing with roles and permissions.
- Barcode scanning.
- PWA installability and offline-friendly workflows.
- Stronger test coverage for auth, inventory math, shopping list behavior, uploads, and export.

## Product Docs

- [`PLAN.md`](PLAN.md) - MVP execution plan.
- [`PRD-EN.md`](PRD-EN.md) - Product requirements in English.
- [`design/DESIGN.md`](design/DESIGN.md) - Design system and visual direction.

## Contributing

This repository is currently shaped as an early MVP. Before making large changes, read the PRD and implementation plan so new work stays aligned with the intended product direction.

Good contribution areas:

- Focused bug fixes.
- Inventory and shopping-list workflow improvements.
- Accessibility improvements.
- Responsive UI polish.
- Tests around stock calculations and movement history.
- Documentation updates that clarify current behavior.

## License

This project is licensed under the GNU General Public License v3.0. See [`LICENSE`](LICENSE) for the full text.
