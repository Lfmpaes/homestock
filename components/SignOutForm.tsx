"use client";

import { logoutAction } from "@/lib/actions";
import { clearOfflinePageCaches } from "@/lib/offline";

/** Sign-out form that also removes pages saved for offline reading from this device. */
export function SignOutForm({ label }: { label: string }) {
  return (
    <form action={logoutAction} onSubmit={() => void clearOfflinePageCaches()}>
      <button className="btn secondary" style={{ width: "100%" }} type="submit">
        {label}
      </button>
    </form>
  );
}
