"use client";

import { useEffect } from "react";
import { clearOfflinePageCaches } from "@/lib/offline";

/**
 * Removes pages saved for offline reading once a sign-in or setup screen is really shown, so nobody is signed in.
 * The address alone is not enough: a signed-in visit to /login shows the loading screen there before its redirect.
 */
export function ClearSavedPages() {
  useEffect(() => {
    void clearOfflinePageCaches();
  }, []);

  return null;
}
