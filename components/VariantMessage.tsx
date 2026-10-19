"use client";

import { useEffect, useRef } from "react";

// Result of a brand, version, stock, or undo action. Server action redirects drop any URL fragment, so the message
// scrolls itself into view; otherwise a result from the bottom of a long page would appear off screen.
export function VariantMessage({ kind, children }: { kind: "error" | "notice"; children: React.ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <p className={`${kind} variant-message`} ref={ref} role={kind === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}
