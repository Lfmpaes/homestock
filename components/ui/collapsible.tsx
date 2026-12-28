"use client";

import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const Collapsible = CollapsiblePrimitive.Root;

export function CollapsibleTrigger({ className, children, ...props }: Omit<CollapsiblePrimitive.Trigger.Props, "className"> & { className?: string }) {
  return (
    <CollapsiblePrimitive.Trigger
      data-slot="collapsible-trigger"
      className={cn(
        "group/collapsible flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg text-left text-sm font-semibold text-foreground transition-colors duration-150 ease-out hover:text-primary data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
      <ChevronDown
        aria-hidden="true"
        className="size-4.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-data-panel-open/collapsible:rotate-180"
        strokeWidth={1.75}
      />
    </CollapsiblePrimitive.Trigger>
  );
}

/**
 * Closed content is unmounted, so its fields are not posted. Pass `keepMounted` when a form needs
 * values from fields inside a closed panel.
 */
export function CollapsibleContent({ className, ...props }: Omit<CollapsiblePrimitive.Panel.Props, "className"> & { className?: string }) {
  return (
    <CollapsiblePrimitive.Panel
      data-slot="collapsible-content"
      className={cn("transition-opacity duration-200 ease-out data-ending-style:opacity-0 data-ending-style:duration-0 data-starting-style:opacity-0", className)}
      {...props}
    />
  );
}
