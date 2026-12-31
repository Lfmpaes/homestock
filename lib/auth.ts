import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSessionRecord,
  deleteSessionRecord,
  getSessionUser,
  hashPassword,
  verifyPassword,
  type SessionUser
} from "./account";
import { db, hasUsers } from "./db";

// Password hashing, sessions, and throttling rules live in lib/account.ts (pure, tested). This module binds
// them to the request: cookies, headers, and redirects.
export { hashPassword, verifyPassword };

const SESSION_COOKIE = "homestock_session";

export async function getSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = await getSessionToken();
  if (!token) return null;
  return getSessionUser(db, token);
}

export async function requireUser() {
  if (!hasUsers()) redirect("/setup");
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function createSession(userId: number) {
  const headerStore = await headers();
  const { token, expiresAt } = createSessionRecord(db, userId, { userAgent: headerStore.get("user-agent") });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    expires: expiresAt
  });
}

// Session cookies are Secure in production. COOKIE_SECURE=false allows plain-HTTP access on a trusted home
// network (for example http://192.168.1.20:7483 from a phone); see docs/deployment.md.
export function secureCookies() {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;
  return process.env.NODE_ENV === "production";
}

export async function clearSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) deleteSessionRecord(db, token);
  cookieStore.delete(SESSION_COOKIE);
}

/**
 * Identifies the caller for per-client login throttling. HomeStock cannot see the TCP address from a server
 * action, and `X-Forwarded-For` is trivially forged by anyone who reaches the app directly, so by default all
 * callers share one bucket ("direct"). Set HOMESTOCK_TRUST_PROXY=1 only when a reverse proxy that appends the real
 * client address (nginx, Caddy, Traefik) is the sole way to reach the app; the last forwarded address is then used.
 */
export async function getClientKey() {
  if (process.env.HOMESTOCK_TRUST_PROXY !== "1") return "direct";
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return (forwarded || headerStore.get("x-real-ip")?.trim() || "direct").slice(0, 64);
}

export async function redirectIfAuthenticated() {
  if (!hasUsers()) redirect("/setup");
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
}
