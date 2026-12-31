import { migrateLegacyUploads } from "./lib/uploads.ts";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_SERVER } from "next/constants";
import type { NextConfig } from "next";

// Baseline hardening headers (see docs/security.md). A Content-Security-Policy is intentionally not set yet:
// Next.js inline scripts and the theme bootstrap script need a nonce-based policy, which is future work.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "same-origin" }
];

const extraDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins: ["homestock.localhost", ...extraDevOrigins],
  experimental: { serverActions: { bodySizeLimit: "51mb" } },
  serverExternalPackages: ["better-sqlite3"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  }
  // Behind a reverse proxy that rewrites the Host header, server actions are rejected unless the public host is
  // listed here: experimental: { serverActions: { allowedOrigins: ["homestock.example.com"] } }. See docs/security.md.
};

export default function config(phase: string) {
  if (phase === PHASE_PRODUCTION_SERVER || phase === PHASE_DEVELOPMENT_SERVER) migrateLegacyUploads();
  return nextConfig;
}
