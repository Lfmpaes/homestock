import type { ReactNode } from "react";
import { Vessel, type VesselShape } from "@/components/Vessel";

type EmptyStateProps = {
  /** `empty` for shelves with nothing on them, `full` when there is nothing left to do. */
  mood?: "empty" | "full";
  children: ReactNode;
  action?: ReactNode;
};

const shelf: { shape: VesselShape; pigment: string; className: string }[] = [
  { shape: "tin", pigment: "beet", className: "w-13" },
  { shape: "jar", pigment: "turmeric", className: "w-17" },
  { shape: "bottle", pigment: "pistachio", className: "w-14" }
];

/** Three containers on a short shelf above a sentence and the next step. */
export function EmptyState({ mood = "empty", children, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-6 rounded-2xl bg-card px-6 py-14 text-center shadow-card">
      <div aria-hidden="true" className="flex items-end gap-3 border-b-6 border-plank px-5 dark:opacity-90">
        {shelf.map(({ className, ...vessel }, index) => (
          <Vessel className={className} delay={index * 60} fill={mood === "full" ? 0.92 : 0} key={vessel.shape} {...vessel} />
        ))}
      </div>
      <p className="max-w-sm text-base text-pretty text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}
