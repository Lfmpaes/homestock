"use client";

import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import { cn } from "@/lib/utils";

type ProgressProps = Omit<ProgressPrimitive.Root.Props, "className" | "children"> & {
  className?: string;
  /** Use `bg-level-low` or `bg-level-out` when the bar shows low stock. */
  indicatorClassName?: string;
};

/** Pass `aria-label` or `aria-labelledby`, and `aria-valuetext` when the percentage alone says too little. */
export function Progress({ className, indicatorClassName, ...props }: ProgressProps) {
  return (
    <ProgressPrimitive.Root data-slot="progress" className={cn("block w-full", className)} {...props}>
      <ProgressPrimitive.Track className="block h-2 overflow-hidden rounded-full bg-level-track">
        <ProgressPrimitive.Indicator className={cn("block h-full rounded-full bg-level-ok transition-[width] duration-300 ease-out", indicatorClassName)} />
      </ProgressPrimitive.Track>
    </ProgressPrimitive.Root>
  );
}
