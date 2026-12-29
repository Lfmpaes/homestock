import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Radio buttons that look like `TabsList`: 16px corners around 12px options with a 4px inset. */
export function SegmentedControl({ label, children }: { label: string; children: React.ReactNode }) {
  return <div aria-label={label} className="flex gap-1 rounded-xl bg-secondary p-1" role="radiogroup">{children}</div>;
}

/** One option. The native radio covers the whole segment, so clicks and arrow keys work without scripts. */
export function SegmentedOption({ children, lang, ...props }: Omit<ComponentProps<"input">, "type" | "className">) {
  return (
    <label className="relative flex min-w-0 flex-1" lang={lang}>
      <input className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0" type="radio" {...props} />
      <span
        className={cn(
          "flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-center text-sm leading-tight font-semibold text-muted-foreground transition-colors duration-150 ease-out",
          "peer-hover:text-foreground peer-checked:bg-surface peer-checked:text-foreground peer-checked:shadow-key dark:peer-checked:bg-surface-highest",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ring"
        )}
      >
        {children}
      </span>
    </label>
  );
}

/** Settings row that holds a title and its control, side by side once there is room. */
export const settingControlRowClass = "grid items-center gap-x-6 gap-y-2.5 px-4 py-4 sm:px-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]";
