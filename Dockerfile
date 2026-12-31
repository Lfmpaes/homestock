# syntax=docker/dockerfile:1

# HomeStock production image.
#
# Bun installs and builds (the lockfile is bun.lock), but the app RUNS on Node.js: better-sqlite3 is
# not supported by the Bun runtime, and `next start` runs on Node. better-sqlite3 and sharp are native
# modules, so the build and runtime stages share the same Debian (glibc) base to keep the binaries
# compatible. Keep the Bun version in sync with "packageManager" in package.json.

ARG NODE_VERSION=24.22.0
ARG BUN_VERSION=1.3.14

FROM oven/bun:${BUN_VERSION}-slim AS bun

# ---- Build stage -------------------------------------------------------------------------------
FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app

COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun

# Install dependencies first so this layer is cached until the lockfile changes.
# Native-module fallback toolchain: only used if no prebuilt better-sqlite3 binary matches.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile \
    || (apt-get update \
        && apt-get install -y --no-install-recommends python3 make g++ \
        && rm -rf /var/lib/apt/lists/* \
        && bun install --frozen-lockfile)

COPY . .

# `next build` imports lib/db.ts, which opens (and migrates) the database. Point it at a throwaway
# path so the image never contains a database; it is deleted right after the build.
ENV NEXT_TELEMETRY_DISABLED=1
RUN DATABASE_PATH=/tmp/build-db/homestock.db bun run build \
    && rm -rf /tmp/build-db

# Bun installs the optional musl (Alpine) binaries too. This image is glibc-only, so drop them
# (about 150 MB) instead of shipping dead weight.
RUN rm -rf node_modules/@next/swc-*-musl node_modules/@img/*musl*

# ---- Runtime stage -----------------------------------------------------------------------------
FROM node:${NODE_VERSION}-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=7483 \
    HOSTNAME=0.0.0.0 \
    UPLOADS_DIR=/app/data/uploads \
    DATABASE_PATH=/app/data/homestock.db

# Full node_modules are needed at runtime: next.config.ts is loaded through typescript, and the
# native modules were installed for this exact base image in the build stage.
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/next.config.ts ./next.config.ts
COPY --from=build --chown=node:node /app/tsconfig.json ./tsconfig.json
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
# Local password-recovery CLI (`node --experimental-strip-types scripts/reset-password.ts`).
COPY --from=build --chown=node:node /app/scripts/reset-password.ts ./scripts/reset-password.ts
COPY --from=build --chown=node:node /app/lib/account.ts ./lib/account.ts
COPY --from=build --chown=node:node /app/lib/uploads.ts ./lib/uploads.ts
COPY --from=build --chown=node:node /app/lib/db-startup.ts ./lib/db-startup.ts
COPY --from=build --chown=node:node /app/lib/migrations.ts ./lib/migrations.ts

# Writable runtime state. Mount volumes here; named volumes inherit this ownership on first use.
RUN mkdir -p /app/data/uploads \
    && chown -R node:node /app/data /app/.next
VOLUME ["/app/data"]

USER node
EXPOSE 7483

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||7483)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

CMD ["node_modules/.bin/next", "start"]
