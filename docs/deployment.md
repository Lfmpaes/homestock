# Deployment Guide

How to run HomeStock for real, on a home server, NAS, or small VPS. HomeStock is a single Node.js process that keeps its data in one SQLite file and a folder of uploaded images, so a deployment is small: one process, two directories to persist, and (recommended) a reverse proxy that provides HTTPS.

Related guides: [Backup and restore](./backup-restore.md) and the [README](../README.md).

## Contents

- [What gets stored where](#what-gets-stored-where)
- [Configuration](#configuration)
- [Option A: Docker](#option-a-docker)
- [Option B: from source (Bun and Node.js)](#option-b-from-source-bun-and-nodejs)
- [Running as a systemd service](#running-as-a-systemd-service)
- [HTTPS and reverse proxy](#https-and-reverse-proxy)
- [File permissions](#file-permissions)
- [Upgrades and rollback](#upgrades-and-rollback)
- [Password recovery](#password-recovery)
- [Browser compatibility](#browser-compatibility)

## What gets stored where

| What | Default location | How to change |
| --- | --- | --- |
| SQLite database (plus `-wal` and `-shm` files next to it) | `data/homestock.db`, relative to the working directory | `DATABASE_PATH` environment variable |
| Uploaded item and variant images (WebP) | `data/uploads/`, relative to the working directory | `UPLOADS_DIR` environment variable |

Everything else (`.next`, `node_modules`, source) can be rebuilt. Back up the database and the uploads folder; see [Backup and restore](./backup-restore.md).

On bare-metal upgrades, files left in the legacy `public/uploads/` directory are still served as a fallback when not found in `UPLOADS_DIR`. Move them into `data/uploads/` (or point `UPLOADS_DIR` at the old folder) when convenient.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_PATH` | `./data/homestock.db` | Database file. Relative paths resolve against the process working directory. The parent directory is created if it is missing. |
| `UPLOADS_DIR` | `./data/uploads` | Directory for uploaded WebP images. Relative paths resolve against the process working directory. The directory is created if it is missing; legacy files in `public/uploads/` are still served as a fallback. |
| `TZ` | Server local time (Compose defaults to `UTC`) | Household time zone as an IANA name, such as `America/Sao_Paulo`; an unknown name silently falls back to UTC. Stock becomes expired at local midnight after its expiration date. |
| `PORT` | `7483` | Port for `bun run start` / `next start` (or pass `-p`). |
| `-H` flag | all interfaces | Bind address, as in `next start -H 127.0.0.1`. Bind to `127.0.0.1` when a reverse proxy runs on the same host. |
| `NODE_ENV` | `production` under `next start` | In production the login cookie is marked `Secure`; see [HTTPS](#https-and-reverse-proxy). |
| `COOKIE_SECURE` | unset | `false` drops the `Secure` flag from both the session and language cookies so other devices can sign in over plain HTTP on a trusted home network; `true` forces it. Unset follows `NODE_ENV`. |

Migrations run automatically the first time the app opens the database, including during `next build` (the build imports the database module). That is why the build commands below point `DATABASE_PATH` at a throwaway file.

## Option A: Docker

The repository ships a multi-stage `Dockerfile` and an example `compose.yaml`. The image:

- builds with Bun (the repository uses `bun.lock`) and runs on Node.js 24 (Debian bookworm slim); `better-sqlite3` and `sharp` are installed for that exact base image;
- contains no database (the build uses a throwaway `DATABASE_PATH`);
- runs as the non-root `node` user (uid/gid 1000) with `NODE_ENV=production`, listens on port 7483, and has a `HEALTHCHECK` that requests `/api/health`;
- declares two volumes: `/app/data` (database) and `/app/data/uploads` (images).

### With Docker Compose

```bash
git clone https://github.com/Lfmpaes/homestock.git
cd homestock
docker compose up -d --build
docker compose ps          # STATUS should become "healthy"
docker compose logs -f homestock
```

The example publishes the app on `127.0.0.1:7483` only, which is what you want behind a reverse proxy. Open `http://homestock.localhost:7483` (or `http://localhost:7483`) on the same machine to create the first user at `/setup`: modern browsers resolve `*.localhost` to `127.0.0.1` automatically (RFC 6761) and treat it as a secure context, so production `Secure` cookies and PWA install work with no extra configuration. To reach it from other devices on your network (such as `https://homestock.local`), see [HTTPS and reverse proxy](#https-and-reverse-proxy).

Data lives in the named volumes `homestock-data` and `homestock-uploads`. They survive `docker compose down` and rebuilds, but not `docker compose down -v`. If you are upgrading an existing deployment, update the uploads volume mount to `/app/data/uploads` (legacy files left under `/app/public/uploads` remain readable as a fallback).

### With plain `docker`

```bash
docker build -t homestock:local .
docker volume create homestock-data
docker volume create homestock-uploads
docker run -d --name homestock --restart unless-stopped \
  -p 127.0.0.1:7483:7483 \
  -e TZ=UTC \
  -v homestock-data:/app/data \
  -v homestock-uploads:/app/data/uploads \
  homestock:local
```

### Bind mounts instead of named volumes

The container user is uid/gid 1000. Directories you bind-mount must be writable by it:

```bash
mkdir -p data uploads
sudo chown 1000:1000 data uploads
# compose: use "./data:/app/data" and "./uploads:/app/data/uploads"
```

If the app logs `SQLITE_CANTOPEN` or `EACCES`, ownership is the usual cause. Named volumes inherit the correct ownership automatically.

### Image size

The image is roughly 900 MB because Next.js ships large native compilers and `next.config.ts` is loaded through TypeScript at runtime. This is a trade-off for keeping `next start` and the default Next.js configuration unchanged.

## Option B: from source (Bun and Node.js)

Requirements: Bun 1.3 or newer (install and build), Node.js 22.6 or newer (the runtime; Node.js 24 is what CI uses). `better-sqlite3` and `sharp` download prebuilt binaries for common platforms. On an unusual platform `better-sqlite3` compiles from source and needs `python3`, `make`, and a C++ compiler.

```bash
git clone https://github.com/Lfmpaes/homestock.git /opt/homestock
cd /opt/homestock
bun install --frozen-lockfile
DATABASE_PATH=/tmp/homestock-build.db bun run build   # throwaway DB: see note below
rm -f /tmp/homestock-build.db*

export DATABASE_PATH=/var/lib/homestock/homestock.db
bun run start                                          # next start on port 7483
```

Notes:

- `bun run start` runs `next start`, which executes on Node.js. HomeStock does not run on the Bun runtime because `better-sqlite3` is not supported there.
- The build opens and migrates the database at `DATABASE_PATH`. Using a throwaway path keeps the build from touching production data, which also matters on upgrades (back up first, then build).
- Set `DATABASE_PATH` to the same value every time you start the app. The default `./data/homestock.db` depends on the working directory.
- Use `bun run start -- -H 127.0.0.1 -p 7483` to bind to localhost only.
- `data/uploads` is resolved against the working directory (`/opt/homestock/data/uploads` above) and can be changed with `UPLOADS_DIR`. To keep images outside the checkout, either point `UPLOADS_DIR` at another directory or replace `data/uploads` with a symlink: `ln -s /var/lib/homestock/uploads data/uploads`.

## Running as a systemd service

Create a dedicated user and state directory:

```bash
sudo useradd --system --home /var/lib/homestock --shell /usr/sbin/nologin homestock
sudo install -d -o homestock -g homestock -m 750 /var/lib/homestock /var/lib/homestock/uploads
sudo chown -R homestock:homestock /opt/homestock/.next
sudo rm -rf /opt/homestock/data/uploads
sudo ln -s /var/lib/homestock/uploads /opt/homestock/data/uploads
```

Alternatively, set `Environment=UPLOADS_DIR=/var/lib/homestock/uploads` in the service unit below instead of using a symlink.

`/etc/systemd/system/homestock.service`:

```ini
[Unit]
Description=HomeStock household inventory
After=network.target

[Service]
Type=simple
User=homestock
Group=homestock
WorkingDirectory=/opt/homestock
Environment=NODE_ENV=production
Environment=DATABASE_PATH=/var/lib/homestock/homestock.db
Environment=PORT=7483
# Adjust the node path (`command -v node`). next start runs on Node.js, not Bun.
ExecStart=/usr/bin/node /opt/homestock/node_modules/next/dist/bin/next start -H 127.0.0.1 -p 7483
Restart=on-failure
RestartSec=5

# Hardening (optional)
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/homestock /opt/homestock/.next

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now homestock
sudo systemctl status homestock
journalctl -u homestock -f
```

If the application fails at startup with a message such as `Database schema version N is newer than this app supports`, see [Upgrades and rollback](#upgrades-and-rollback).

## HTTPS and reverse proxy

Run HomeStock behind a reverse proxy that terminates HTTPS. This is needed for more than privacy:

- **Session cookies are `Secure` in production.** Browsers accept `Secure` cookies only over HTTPS, with the exception of `localhost` and `*.localhost` (such as `http://homestock.localhost:7483`). Opening the app at `http://192.168.1.20:7483` or plain `http://homestock.local` from a phone will show the login page, but the session cookie will not be kept, so you will be sent back to the login screen. Use HTTPS (or a tunnel/VPN that gives you HTTPS) for every device other than the server itself. On a trusted home network you can instead set `COOKIE_SECURE=false`; both the session and language cookies then travel unencrypted, so anyone on the network can capture the session.
- **PWA install and service workers require HTTPS** (again with a `localhost` / `*.localhost` exception). See [Browser compatibility](#browser-compatibility).

Keep the app itself on `127.0.0.1` (or the Docker host loopback) so that only the proxy can reach it.

### Caddy

Caddy obtains and renews certificates automatically for a public domain. `Caddyfile`:

```caddyfile
homestock.example.com {
    reverse_proxy 127.0.0.1:7483
}
```

Caddy forwards the original `Host` and sets `X-Forwarded-Host` and `X-Forwarded-Proto`, so no extra headers are needed.

### Local network name (`https://homestock.local`)

On the server itself, `http://homestock.localhost:7483` works out of the box without touching `/etc/hosts` or DNS. To give phones and laptops on your home network a clean address without a port number (such as `https://homestock.local` or `https://homestock.home.arpa`), pair a local DNS / mDNS record with a reverse proxy:

1. **Resolve the name on your LAN:**
   - **Router / Pi-hole / AdGuard Home DNS** (recommended): add a local DNS record pointing `homestock.local` (or `homestock.home.arpa`) to your server's LAN IP.
   - **mDNS (Avahi on Linux):** publish `homestock.local` from the host (`avahi-publish -a -R homestock.local <server-lan-ip>` or an Avahi alias service). Note that standard bridge-mode Docker containers cannot broadcast mDNS across your LAN on their own.
2. **Terminate HTTPS with Caddy** so `Secure` login cookies and PWA install work on phones:

```caddyfile
homestock.local {
    tls internal
    reverse_proxy 127.0.0.1:7483
}
```

Install Caddy's local root certificate on your household devices so the browser trusts `https://homestock.local`. (If you skip HTTPS on a trusted LAN and serve plain HTTP, you must set `COOKIE_SECURE=false` and browsers will not enable PWA installation.)

### nginx

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name homestock.example.com;

    ssl_certificate     /etc/letsencrypt/live/homestock.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/homestock.example.com/privkey.pem;

    # Item photos are resized to at most 1600 px and capped at 5 MB by the app, but camera
    # uploads are sent as-is before that. Leave headroom.
    client_max_body_size 12m;

    location / {
        proxy_pass http://127.0.0.1:7483;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
    }
}

server {
    listen 80;
    server_name homestock.example.com;
    return 301 https://$host$request_uri;
}

# Required by the Upgrade/Connection headers above (put this in the http {} context).
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}
```

### Server actions and the Origin check

HomeStock saves data through Next.js server actions. Next.js rejects a server action request when the `Origin` header does not match the host the app sees (`Host` or `X-Forwarded-Host`). Symptoms are forms that fail with "Invalid Server Actions request" in the server log.

- If the proxy passes the public host name through (the Caddy and nginx examples above do), nothing else is needed.
- If the public host differs from what the app sees (a proxy that rewrites `Host`, or access through several names), allow the public origin explicitly in `next.config.ts` and rebuild:

```ts
const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  experimental: {
    serverActions: {
      allowedOrigins: ["homestock.example.com"]
    }
  }
};
```

`allowedOrigins` takes host names (optionally with a port), not full URLs. This setting is compiled into the build, so it requires a rebuild (or an image rebuild).

## File permissions

- The user running the app needs read/write access to the database directory (not just the file: SQLite creates `homestock.db-wal` and `homestock.db-shm` next to it) and to the uploads directory (`data/uploads` by default, or `UPLOADS_DIR`).
- The app also writes its image cache under `.next/cache`, so `.next` must be writable too.
- Keep both directories private: `chmod 750` for directories and `640` for the database, owned by the service user. Uploaded images are served only to signed-in sessions through the `/uploads/<name>` route, but the database holds password hashes and sessions and photos may still be personal.
- In Docker, the user is uid/gid 1000 (`node`); see [bind mounts](#bind-mounts-instead-of-named-volumes).

## Upgrades and rollback

HomeStock applies database migrations automatically at startup, in order, each inside a transaction. Migrations only move forward.

**Always take a backup before upgrading** (see [Backup and restore](./backup-restore.md)). A migration that fails is rolled back and the app refuses to start, but a backup is the only way back from a version change.

Docker Compose:

```bash
# 1. Back up the database and uploads first (docs/backup-restore.md)
git pull
docker compose build --pull
docker compose up -d
docker compose logs -f homestock     # watch for migration or startup errors
```

From source:

```bash
# 1. Back up first
sudo systemctl stop homestock
git pull
bun install --frozen-lockfile
DATABASE_PATH=/tmp/homestock-build.db bun run build && rm -f /tmp/homestock-build.db*
sudo systemctl start homestock
```

**Downgrades are not supported.** The schema version is stored in `PRAGMA user_version`. A database that is newer than the app is refused with a `MigrationError`:

```
Database schema version 5 is newer than this app supports (3). Update HomeStock before opening this database.
```

This protects your data when an older checkout or image is started against a newer database. To roll back to an older release:

1. Stop the app.
2. Restore the database backup taken before the upgrade (and the matching uploads, if you removed images since).
3. Start the older version.

Restoring only the application without restoring the database will fail with the error above.

## Password recovery

If the household password is forgotten, reset it locally without erasing items, history, uploads, or settings. The command opens an existing SQLite database, validates the new password (8–200 characters), updates the stored password hash, revokes all active sessions for that account, and clears both the username lockout and the default `client:direct` lockout. It never accepts a password as a CLI argument; enter it at the hidden prompt or pipe it through `--stdin`. Use `--username <name>` when more than one account exists.

### From source (Bun / Node.js)

Run the command from the project checkout with `DATABASE_PATH` pointing at the same database the app uses (it defaults to `data/homestock.db`):

```bash
bun run reset-password
bun run reset-password --username alice
DATABASE_PATH=/var/lib/homestock/homestock.db bun run reset-password
printf '%s\n' 'new-password' | bun run reset-password --stdin
```

The `reset-password` package script runs `node --experimental-strip-types scripts/reset-password.ts`, so Node.js executes it even when invoked through Bun. The interactive prompt hides what you type and asks for confirmation.

### With Docker

The runtime image contains Node.js 24, not Bun, so invoke the script directly with `node`. Use `-it` for the hidden interactive prompt:

```bash
docker compose exec -it homestock node --experimental-strip-types scripts/reset-password.ts
docker compose exec -it homestock node --experimental-strip-types scripts/reset-password.ts --username alice
printf '%s\n' 'new-password' | docker compose exec -T homestock node --experimental-strip-types scripts/reset-password.ts --stdin
```

For plain `docker` (without Compose), use `docker exec -it` for the interactive prompt and `docker exec -i` for `--stdin`:

```bash
docker exec -it homestock node --experimental-strip-types scripts/reset-password.ts
printf '%s\n' 'new-password' | docker exec -i homestock node --experimental-strip-types scripts/reset-password.ts --stdin
```

## Browser compatibility

HomeStock targets the current stable releases of:

| Browser | Notes |
| --- | --- |
| Google Chrome (desktop and Android) | Fully supported. Can install the app from the address bar or the menu once served over HTTPS. |
| Mozilla Firefox | Fully supported. Firefox on desktop has limited or no support for installing web apps; use it as a normal tab. Firefox for Android can add a home screen shortcut. |
| Microsoft Edge | Fully supported (same engine as Chrome). Can install the app from the address bar. |
| Safari (macOS, iOS, iPadOS) | Fully supported on current versions. On iOS use Share, then Add to Home Screen. |

Older browsers are not tested. The interface is responsive and designed phone-first; check it on a narrow viewport.

Installable-app (PWA) notes:

- **HTTPS is required** for installation and service workers. The exception is `localhost`, which is handy for trying things out on the server itself but does not help other devices.
- **iOS and iPadOS:** open the site in Safari, tap Share, choose Add to Home Screen. On iOS the home-screen app can keep its own cookies and storage, so you may need to sign in again after adding it. Self-signed certificates do not work for installation; use a certificate trusted by the device (Let's Encrypt, or install your local CA).
- **Android (Chrome):** use the install prompt or the menu entry Install app / Add to Home screen.
- **Desktop (Chrome, Edge):** use the install icon in the address bar.
