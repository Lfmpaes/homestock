"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from "lucide-react";
import { Toaster as SonnerToaster } from "sonner";

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

// Colors come from the palette tokens, so they follow `data-theme` through CSS alone.
const toasterStyle = {
  "--normal-bg": "var(--popover)",
  "--normal-text": "var(--popover-foreground)",
  "--normal-border": "var(--border)",
  "--border-radius": "0.75rem",
  fontFamily: "inherit"
} as CSSProperties;

/** App-wide toast outlet, rendered once in `app/layout.tsx`. Show one with `toast()` from `sonner`. */
export function Toaster({ label }: { label: string }) {
  const theme = useSyncExternalStore(
    subscribeToTheme,
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => "light" as const
  );

  return (
    <SonnerToaster
      containerAriaLabel={label}
      icons={{
        success: <CircleCheck aria-hidden="true" className="size-4.5 text-success" />,
        info: <Info aria-hidden="true" className="size-4.5 text-primary" />,
        warning: <TriangleAlert aria-hidden="true" className="size-4.5 text-warning" />,
        error: <CircleAlert aria-hidden="true" className="size-4.5 text-danger" />,
        loading: <LoaderCircle aria-hidden="true" className="size-4.5 animate-spin text-muted-foreground" />
      }}
      // Phones: sit above the bottom navigation.
      mobileOffset={{ bottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
      position="bottom-right"
      style={toasterStyle}
      theme={theme}
      toastOptions={{ classNames: { toast: "shadow-popover!", description: "text-muted-foreground!" } }}
    />
  );
}
