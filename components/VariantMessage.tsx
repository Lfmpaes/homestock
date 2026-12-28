"use client";

import { useEffect, useRef } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";

// Result of a server action. Its redirect drops any URL fragment, so the message scrolls itself into view;
// otherwise a result from the bottom of a long page would appear off screen.
export function VariantMessage({ kind, children }: { kind: "error" | "notice"; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const Icon = kind === "error" ? CircleAlert : CircleCheck;

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "center" });
  }, []);

  return (
    // Migrated pages space their children themselves; pages still on app/legacy.css need the margin.
    <Alert className="[.legacy-content>&]:mb-4" ref={ref} role={kind === "error" ? "alert" : "status"} variant={kind === "error" ? "danger" : "success"}>
      <Icon aria-hidden="true" strokeWidth={1.75} />
      <span>{children}</span>
    </Alert>
  );
}
