"use client";

import { usePathname } from "next/navigation";
import { AppFrame, type AppFrameLabels, type AppSection } from "@/components/AppFrame";

const sections: Record<AppSection, true> = {
  dashboard: true,
  inventory: true,
  "shopping-list": true,
  history: true,
  settings: true,
  notifications: true
};

function sectionOf(pathname: string) {
  const [, first, second] = pathname.split("/");
  // The print view has no navigation.
  return Object.hasOwn(sections, first) && second !== "print" ? (first as AppSection) : null;
}

/**
 * Shown between pages. The navigation stays where it is, and the placeholders wait a moment, so a page that opens
 * right away does not flash them. Carries no household data: it can appear before the sign-in check is done.
 */
export function LoadingScreen({ frame, label }: { frame: AppFrameLabels; label: string }) {
  const section = sectionOf(usePathname());
  const status = <p className="sr-only" role="status">{label}</p>;
  if (!section) return <main className="min-h-dvh">{status}</main>;

  return (
    <AppFrame active={section} labels={frame}>
      {status}
      <div aria-hidden="true" className="mx-auto w-full max-w-7xl animate-rise space-y-6 [animation-delay:200ms]">
        <div className="flex h-12 items-end md:mt-2"><div className="h-9 w-44 rounded-lg bg-surface-high" /></div>
        <div className="h-44 rounded-2xl bg-card shadow-card" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((key) => <div className="h-52 rounded-2xl bg-card shadow-card" key={key} />)}
        </div>
      </div>
    </AppFrame>
  );
}
