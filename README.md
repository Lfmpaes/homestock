<div align="center">
  <img src="./public/homestock-icon.svg" alt="HomeStock logo" width="96" />

  <h1>HomeStock</h1>

  <p>Self-hosted household inventory manager for groceries, pantry staples, and everyday supplies.</p>

  <p>
    <a href="https://github.com/Lfmpaes/homestock/releases"><img src="https://img.shields.io/badge/version-1.0.0--rc3-3d1837?style=flat-square" alt="Version v1.0.0-rc3" /></a>
    <a href="https://github.com/Lfmpaes/homestock/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Lfmpaes/homestock/ci.yml?branch=main&style=flat-square&label=CI" alt="CI status" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-GPLv3-2f6f4e?style=flat-square" alt="GPLv3 License" /></a>
  </p>

  <p>
    <strong>English</strong> · <a href="./README.pt-BR.md">Português (Brasil)</a>
  </p>
</div>

<br />

![HomeStock dashboard](./docs/screenshots/home-desktop.png)

<details>
  <summary>More screenshots (Inventory, Onboarding, Shopping list, Dark mode)</summary>
  <br />
  <p align="center">
    <img src="./docs/screenshots/inventory-desktop.png" alt="Inventory view on desktop" width="760" />
  </p>
  <p align="center">
    <img src="./docs/screenshots/onboarding-desktop.png" alt="Guided onboarding on desktop" width="760" />
  </p>
  <p align="center">
    <img src="./docs/screenshots/shopping-mobile.png" alt="Shopping list on mobile" width="280" />
    &nbsp;&nbsp;
    <img src="./docs/screenshots/inventory-dark-mobile.png" alt="Inventory in dark mode on mobile" width="280" />
  </p>
</details>

## Features

- **Inventory & brands:** Track quantities, keep-on-hand targets, restock thresholds, storage spots, photos, barcodes, and multiple brands or sizes per item.
- **Expiration tracking:** See expired and expiring-soon items on the dashboard and know which purchase to use first.
- **Shopping list:** Combine automatic target-based suggestions with manual items, mark purchases back into stock in one tap, group by category, and export as text, CSV, or print view.
- **Audit-safe history:** Every adjustment, purchase, correction, disposal, and location transfer is logged with non-destructive undo.
- **Local-first & portable:** Runs on a single SQLite file with local WebP uploads, full ZIP backup/restore, and CSV import/export.
- **Installable PWA:** Responsive desktop and mobile UI, 5 light/dark color palettes, English and Portuguese (`pt-BR`), and offline reading of visited pages.

## Quick Start

### Docker Compose

```bash
git clone https://github.com/Lfmpaes/homestock.git
cd homestock
docker compose up -d --build
```

Open `http://homestock.localhost:7483` (or `http://localhost:7483`), create your first account on `/setup`, and follow the guided 3-step onboarding to set household preferences, optional groups and storage spots, and a starter kit. Persistent data is stored in Docker volumes (`homestock-data` and `homestock-uploads`) defined in [`compose.yaml`](./compose.yaml).

### Local (Bun + Node.js)

Requires Bun `1.3+` and Node.js `22.6+`.

```bash
bun install
bun run build
bun run start
```

For local development with hot reload, use `bun run dev`. To populate ~50 sample items after the database is initialized, run `bun run seed:sample`.

Forgot the account password? Reset it locally without erasing household data with `bun run reset-password` (for Docker, use the Node command in [`docs/deployment.md`](./docs/deployment.md#password-recovery)).

## Configuration

HomeStock runs with sensible defaults and no required environment variables.

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | HTTP port the server listens on | `7483` |
| `DATABASE_PATH` | Path to the SQLite database file | `./data/homestock.db` |
| `UPLOADS_DIR` | Directory for uploaded WebP photos | `./data/uploads` |
| `TZ` | Server time zone (IANA format, e.g. `America/Sao_Paulo`) | `UTC` |
| `COOKIE_SECURE` | Set to `false` only for plain-HTTP access on a trusted LAN/Tailnet | `true` in production |

For HTTPS reverse proxies (Caddy/nginx), a `homestock.local` LAN address, `systemd`, file permissions, and upgrades, see [`docs/deployment.md`](./docs/deployment.md).

## Documentation

- [Deployment](./docs/deployment.md) — Docker, production builds, reverse proxy, and upgrades
- [Backup & Restore](./docs/backup-restore.md) — in-app ZIP backups and manual SQLite/upload recovery
- [Security](./docs/security.md) — authentication, sessions, uploads, and CSV safety
- [Changelog](./CHANGELOG.md) · [Roadmap](./ROADMAP.md) · [Contributing](./CONTRIBUTING.md)

## License

HomeStock is licensed under the [GNU General Public License v3.0](./LICENSE).
