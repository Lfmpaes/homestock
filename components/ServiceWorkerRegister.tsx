"use client";

import { useEffect } from "react";

/** Registers the offline-reading service worker, in production builds only. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Offline reading is an enhancement; the app works without it.
    });
  }, []);

  return null;
}
