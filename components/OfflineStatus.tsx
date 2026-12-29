"use client";

import { useEffect, useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";
import { Alert } from "@/components/ui/alert";

type OfflineStatusProps = {
  title: string;
  message: string;
};

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

function useIsOnline() {
  // The server and the first client render assume online so hydration always matches.
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

/**
 * Polite status banner shown while the device is offline. While offline it also stops form
 * submissions that would change data (server actions use POST forms); search and filter forms
 * (GET) still work against saved pages. Nothing is queued: changes are simply unavailable.
 */
export function OfflineStatus({ title, message }: OfflineStatusProps) {
  const online = useIsOnline();

  useEffect(() => {
    if (online) return;
    const root = document.documentElement;
    root.dataset.offline = "true";

    function blockChanges(event: SubmitEvent) {
      const form = event.target;
      // Server action forms rendered in the browser (inside sheets, for example) carry no method attribute,
      // so everything that is not an explicit GET form counts as a change.
      if (form instanceof HTMLFormElement && form.getAttribute("method")?.toLowerCase() !== "get") {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    document.addEventListener("submit", blockChanges, true);
    return () => {
      document.removeEventListener("submit", blockChanges, true);
      delete root.dataset.offline;
    };
  }, [online]);

  return (
    <div className="sticky top-[4.25rem] z-10 md:top-3 print:hidden" role="status" aria-live="polite">
      {online ? null : (
        <Alert className="mb-4 shadow-popover" variant="warning">
          <WifiOff aria-hidden="true" strokeWidth={1.75} />
          <span>
            <strong>{title}</strong> <span>{message}</span>
          </span>
        </Alert>
      )}
    </div>
  );
}
