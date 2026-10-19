"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { clearOfflinePageCaches } from "@/lib/offline";

/**
 * Registers the offline-reading service worker in production builds only, and clears saved pages
 * whenever the user lands on the login or setup screens (signed out, or session ended).
 */
export function ServiceWorkerRegister() {
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Offline reading is an enhancement; the app works without it.
    });
  }, []);

  useEffect(() => {
    if (pathname === "/login" || pathname === "/setup") void clearOfflinePageCaches();
  }, [pathname]);

  return null;
}
