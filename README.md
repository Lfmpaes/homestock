<div align="center">
  <img src="./logo/logo-v3.svg" alt="HomeStock logo" width="168" />

  <h1>HomeStock</h1>

  **🏠 A local-first household inventory manager for groceries, pantry staples, cleaning supplies, and everyday consumables.**

  ![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=nextdotjs)
  ![React](https://img.shields.io/badge/React-19-149eca?style=for-the-badge&logo=react&logoColor=white)
  ![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
  ![SQLite](https://img.shields.io/badge/SQLite-local-003b57?style=for-the-badge&logo=sqlite&logoColor=white)
  ![Version](https://img.shields.io/badge/version-1.0.0--rc1-f59e0b?style=for-the-badge)
  ![License](https://img.shields.io/badge/license-GPLv3-2f855a?style=for-the-badge)
</div>

## ✨ Overview

HomeStock helps you answer the practical questions that usually get solved by memory, sticky notes, or opening every cabinet:

- 🥫 What do we already have at home?
- 📉 What is running low?
- 🛒 What should go on the shopping list?
- 📦 Where is a product stored?
- 🕒 When did stock change, and by how much?

The current app is a self-hosted, single-household `v1.0.0-rc1` release candidate built with Next.js App Router and SQLite. It runs locally, keeps inventory data in a local database, and stores uploaded item images on disk.

## 🚀 Major Features

| Feature | What it does |
| --- | --- |
| 🗂️ Inventory management | Create household item types with brands and sizes (a usual choice, photos, and barcodes), quantities, targets, storage locations, notes, and images. |
| 📊 Stock visibility | See low-stock items, below-target quantities, and recent movement from the dashboard. |
| ➕ Quick adjustments | Add or consume stock with movement history recorded automatically. |
| 🧮 Corrections and undo | See what you have per purchase, set exact amounts with a reason, mark stock finished, record thrown-away or expired stock, move stock between storage spots, and undo any change with a new entry (nothing is ever deleted). Item, brand, and stock detail edits show up in History too. |
| 🧾 Purchase tracking | Log purchases into a chosen brand or size (or add a new one on the spot), create inventory batches, and keep a clean audit trail. |
| ⏰ Expiration tracking | See expired and "expires soon" states on inventory cards and item details, a "Use soon" dashboard section (expired items, then items expiring within 7 days), and which purchase to use first on the item page (expired stock is never suggested). |
| 🛒 Shopping list | Combine automatic target-based suggestions with your own items, change amounts, hide and restore suggestions, mark purchases with brand, spot, dates, and price, group by category, and share as text, CSV, or a print view. |
| 🖼️ Local image uploads | Validate, resize, convert to WebP, and store product images in `public/uploads`. |
| 🔐 Local auth | Use a simple local account with username/password login and session cookies. |
| 💾 Local-first storage | Keep data in SQLite with no external account provider or cloud database required. |

## 🧰 Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 App Router |
| UI | React 19, Tailwind CSS v4, shadcn/ui (Base UI) |
| Language | TypeScript |
| Database | SQLite via `better-sqlite3` |
| Auth | Local username/password, signed session cookies |
| Images | `sharp` for resize, compression, and WebP conversion |
| Package manager | Bun |

## 📸 Screenshots

| Home (Desktop) | Inventory (Desktop) |
| --- | --- |
| <img src="./docs/screenshots/home-desktop.png" alt="HomeStock Home desktop view" width="560" /> | <img src="./docs/screenshots/inventory-desktop.png" alt="HomeStock Inventory desktop view" width="560" /> |

| Shopping List (Mobile) | Inventory Dark Mode (Mobile) |
| --- | --- |
| <img src="./docs/screenshots/shopping-mobile.png" alt="HomeStock Shopping List mobile view" width="280" /> | <img src="./docs/screenshots/inventory-dark-mobile.png" alt="HomeStock Inventory dark mobile view" width="280" /> |

## 🏗️ Current Status

HomeStock **v1.0.0-rc1** is the first release candidate for `1.0.0` for self-hosted, single-household daily use, featuring the **Larder** interface with five selectable light/dark color palettes. See [`CHANGELOG.md`](CHANGELOG.md) for the full release summary and Semantic Versioning policy.

Currently implemented:

- ✅ Local SQLite persistence
- ✅ First-user setup
- ✅ Username/password login with failed-login lockout
- ✅ Account and security settings: change password, signed-in devices, delete account
- ✅ Dashboard overview
- ✅ Inventory management with search (name, brand, barcode, spot, notes), filters (group, subgroup, spot, status, expiration, missing photo, archived), sorting, and expandable card summaries
- ✅ Item detail, editing, and archive/restore workflows
- ✅ Quantity adjustments
- ✅ Purchase entries
- ✅ Expiration tracking, household preferences (currency, time zone, expiration alert window, correction reason requirement), and local in-app notifications with per-item mute toggle
- ✅ Shopping list workflow
- ✅ Movement history with item, group, change-type, and date-range filters, pagination, responsible user, and undo links
- ✅ Stock per purchase ("What you have"), exact-amount corrections, finish/thrown away/expired, moving stock between spots, undo, and item/brand change history
- ✅ Full local ZIP backup/restore (SQLite snapshot + uploaded photos) and CSV import/export (inventory, brands, stock entries, movements, audit events, and shopping list)
- ✅ Local image uploads
- ✅ Editable categories, subcategories, and storage locations
- ✅ Installable PWA with offline reading of recently viewed pages

Planned for post-v1.0:

- 👥 Multi-user households with roles and shared access
- 📷 Camera barcode scanning and product lookup
- 📊 Spending, consumption, and waste reports
- 📲 Offline write queue with conflict handling (offline reading is already available)

## 🛠️ Local Setup

### Requirements

- Bun `1.3` or newer
- Node.js `22.6` or newer (Node.js 24 is used in CI)

### Install

```bash
bun install
```

### Run the app

```bash
bun run dev
```

Open the local URL printed by the dev server, usually `http://localhost:3000`.

On first launch, HomeStock redirects to `/setup` so you can create the first local user.

### Build

```bash
bun run build
bun run start
```

### Install on a phone or desktop

HomeStock is an installable web app. Browsers only offer installation and service workers on HTTPS (or `localhost`), so serve a production build (`bun run build` and `bun run start`) behind HTTPS, then use "Install app" or "Add to Home Screen" (Share menu on iOS Safari). Recently viewed pages stay readable offline, and an offline banner explains that changes are unavailable until you reconnect. Signing out removes the saved pages from the device. Changes made while offline are not queued. The service worker is only registered in production builds, not in `bun run dev`.

### Lint

```bash
bun run lint
```

Runs ESLint 9 with `eslint-config-next` (`--max-warnings=0`).

### Typecheck

```bash
bun run typecheck
```

### Tests

```bash
bun run test
```

Covers stock calculations, transactional inventory mutations, variants, batches/reversals, history filters/pagination, inventory search/filters/sorting, expiration tracking, shopping list lifecycle, account security, uploads, CSV import/export, backup/restore, preferences/notifications, and schema migrations.

### Sample data

```bash
bun run seed:sample
```

Adds around 50 sample household items across food, cleaning, personal care, paper goods, pets, and medicine, with purchase and consumption history, expiring batches, and manual shopping list entries. Run it after the app has created the database. Rerunning skips items that already exist by name. Respects `DATABASE_PATH`.

## ⚙️ Configuration

HomeStock works without environment variables.

- 🗄️ Default database path: `data/homestock.db`
- 🖼️ Upload directory: `public/uploads`
- 🎨 App icon: `assets/homestock-icon.svg`
- 🔧 Override database path with `DATABASE_PATH=./data/custom.db bun run dev`

## 🚢 Deployment

Run HomeStock on a home server with Docker or directly with Bun and Node.js:

```bash
docker compose up -d --build   # http://localhost:3000, data in named volumes
```

- [`docs/deployment.md`](docs/deployment.md) - Docker and compose, production build and `systemd`, HTTPS reverse proxy (Caddy and nginx), file permissions, upgrades, and browser compatibility
- [`docs/backup-restore.md`](docs/backup-restore.md) - Safe SQLite and uploads backups (including Docker volumes), restore steps, and verification

## 📚 Project Docs

- [`CHANGELOG.md`](CHANGELOG.md) - Release notes and Semantic Versioning policy
- [`PRD.md`](PRD.md) - Product requirements and domain direction
- [`PLAN.md`](PLAN.md) - MVP implementation plan
- [`CHECKLIST.md`](CHECKLIST.md) - Execution checklist
- [`ROADMAP.md`](ROADMAP.md) - Planned releases, priorities, and long-term direction
- [`CONTRIBUTING.md`](CONTRIBUTING.md) - Development setup and contribution guidelines
- [`SECURITY.md`](SECURITY.md) - Security reporting and self-hosting precautions
- [`docs/security.md`](docs/security.md) - Authentication, session, and export security notes
- [`design/DESIGN.md`](design/DESIGN.md) - Design system and visual direction

## 🗺️ Roadmap

See the full [HomeStock roadmap](ROADMAP.md) for planned releases and development priorities. The work toward the first stable release is broken down in [docs/agents/v1.md](docs/agents/v1.md).

## 🤝 Contributing

This repository is still an early MVP. Before making broad changes, read the PRD and implementation plan so new work stays aligned with the product direction.

Good contribution areas:

- Focused bug fixes
- Inventory and shopping-list workflow improvements
- Accessibility fixes
- Responsive UI polish
- Documentation updates that clarify current behavior

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, checks, and pull request expectations.

## 📄 License

This project is licensed under the GNU General Public License v3.0. See [`LICENSE`](LICENSE) for the full text.
