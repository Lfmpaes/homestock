"use client";

import { SlidersHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type InventoryFilterSheetProps = {
  activeCount: number;
  labels: { button: string; active: string; title: string; close: string };
  /** The filter form. */
  children: React.ReactNode;
};

/** Filters button and drawer: from the right on wide screens, from the bottom on phones. */
export function InventoryFilterSheet({ activeCount, labels, children }: InventoryFilterSheetProps) {
  return (
    <Sheet>
      <SheetTrigger className={cn(buttonVariants({ variant: "outline" }), "min-h-12 rounded-xl px-3.5 sm:px-4")}>
        <SlidersHorizontal aria-hidden="true" strokeWidth={2} />
        <span className="max-sm:sr-only">{labels.button}</span>
        {activeCount > 0 ? (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs leading-none font-bold text-primary-foreground tabular-nums">
            <span aria-hidden="true">{activeCount}</span>
            <span className="sr-only">{labels.active}</span>
          </span>
        ) : null}
      </SheetTrigger>
      <SheetContent closeLabel={labels.close}>
        <SheetHeader>
          <SheetTitle>{labels.title}</SheetTitle>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}
