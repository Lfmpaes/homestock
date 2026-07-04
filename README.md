<div align="center">
  <img src="./logo/logo-v3.svg" alt="HomeStock logo" width="168" />

  <h1>HomeStock</h1>

  **🏠 A local-first household inventory manager for groceries, pantry staples, cleaning supplies, and everyday consumables.**

  ![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=nextdotjs)
  ![React](https://img.shields.io/badge/React-19-149eca?style=for-the-badge&logo=react&logoColor=white)
  ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
  ![SQLite](https://img.shields.io/badge/SQLite-local-003b57?style=for-the-badge&logo=sqlite&logoColor=white)
  ![Status](https://img.shields.io/badge/status-MVP%20in%20development-f59e0b?style=for-the-badge)
  ![License](https://img.shields.io/badge/license-GPLv3-2f855a?style=for-the-badge)
</div>

## ✨ Overview

HomeStock helps you answer the practical questions that usually get solved by memory, sticky notes, or opening every cabinet:

- 🥫 What do we already have at home?
- 📉 What is running low?
- 🛒 What should go on the shopping list?
- 📦 Where is a product stored?
- 🕒 When did stock change, and by how much?

The current app is a self-hosted, single-user MVP built with Next.js App Router and SQLite. It runs locally, keeps inventory data in a local database, and stores uploaded item images on disk.

## 🚀 Major Features

| Feature | What it does |
| --- | --- |
| 🗂️ Inventory management | Create household item types, variants, quantities, targets, storage locations, notes, and images. |
| 📊 Stock visibility | See low-stock items, below-target quantities, and recent movement from the dashboard. |
| ➕ Quick adjustments | Add or consume stock with movement history recorded automatically. |
| 🧾 Purchase tracking | Log purchases, create inventory batches, and keep a clean audit trail. |
| 🛒 Shopping list | Combine automatic target-based suggestions with manual shopping items. |
| 🖼️ Local image uploads | Validate, resize, convert to WebP, and store product images in `public/uploads`. |
| 🔐 Local auth | Use a simple local account with username/password login and session cookies. |
| 💾 Local-first storage | Keep data in SQLite with no external account provider or cloud database required. |

## 🧰 Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 App Router |
| UI | React 19, global CSS |
| Language | TypeScript |
| Database | SQLite via `better-sqlite3` |
| Auth | Local username/password, signed session cookies |
| Images | `sharp` for resize, compression, and WebP conversion |
| Package manager | Bun |

## 📸 Screenshots

TBA

## 🏗️ Current Status

HomeStock is currently in **MVP development**.

Implemented today:

- ✅ Local SQLite persistence
- ✅ First-user setup
- ✅ Username/password login
- ✅ Dashboard overview
- ✅ Inventory management
- ✅ Quantity adjustments
- ✅ Purchase entries
- ✅ Shopping list workflow
- ✅ Movement history
- ✅ CSV export
- ✅ Local image uploads

Planned next:

- 🧩 Editable categories and storage locations
- 📄 Richer item detail pages
- ⏰ Expiration-date views and alerts
- 📷 Barcode scanning
- 👥 Household sharing
- 📱 PWA and offline polish

## 🛠️ Local Setup

### Requirements

- Bun `1.3` or newer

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

### Lint

```bash
bun run lint
```

`bun run lint` currently calls `next lint`; depending on the installed Next.js version and local configuration, lint setup may still need adjustment.

## ⚙️ Configuration

HomeStock works without environment variables.

- 🗄️ Default database path: `data/homestock.db`
- 🖼️ Upload directory: `public/uploads`
- 🔧 Override database path with `DATABASE_PATH=./data/custom.db bun run dev`

## 📚 Project Docs

- [`PRD.md`](PRD.md) - Product requirements and domain direction
- [`PLAN.md`](PLAN.md) - MVP implementation plan
- [`CHECKLIST.md`](CHECKLIST.md) - Execution checklist
- [`design/DESIGN.md`](design/DESIGN.md) - Design system and visual direction

## 🗺️ Roadmap

Planned improvements include:

- Better history filtering
- CSV import and richer exports
- Variant management beyond the initial item flow
- Stronger test coverage for auth, inventory math, shopping lists, uploads, and export

## 🤝 Contributing

This repository is still an early MVP. Before making broad changes, read the PRD and implementation plan so new work stays aligned with the product direction.

Good contribution areas:

- Focused bug fixes
- Inventory and shopping-list workflow improvements
- Accessibility fixes
- Responsive UI polish
- Documentation updates that clarify current behavior

## 📄 License

This project is licensed under the GNU General Public License v3.0. See [`LICENSE`](LICENSE) for the full text.
