"use client";

import { Layers } from "lucide-react";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import type { InventorySummary } from "@/lib/inventory-query";
import { cn } from "@/lib/utils";

type InventoryBatchPopoverProps = {
  title: string;
  itemName: string;
  /** Texts are already translated and formatted. */
  entries: { label: string; quantity: string; location: string | null; expiration: string | null; state: InventorySummary["state"] }[];
};

/** What is in stock, where, and until when. Floats above the page, so opening it never resizes a card. */
export function InventoryBatchPopover({ title, itemName, entries }: InventoryBatchPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${entries.length} · ${title}: ${itemName}`}
        className={cn(
          // The pseudo-element extends the 28px pill to a 44px touch target.
          "relative z-10 inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md bg-surface/90 px-2 text-xs font-semibold text-muted-foreground shadow-key tabular-nums",
          "transition-[color,background-color,scale] duration-150 ease-out active:scale-95 after:absolute after:-inset-2 hover:bg-surface hover:text-foreground data-popup-open:bg-surface data-popup-open:text-foreground"
        )}
        title={title}
      >
        <Layers aria-hidden="true" className="size-3.5" strokeWidth={2} />
        {entries.length}
      </PopoverTrigger>
      <PopoverContent align="end" className="gap-2">
        <PopoverTitle>{title}</PopoverTitle>
        <ul className="divide-y divide-border">
          {entries.map(({ label, quantity, location, expiration, state }, index) => (
            <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 py-2.5 first:pt-0 last:pb-0" key={index}>
              <span className="font-medium wrap-anywhere">{label}</span>
              <span className="font-semibold tabular-nums">{quantity}</span>
              {location || expiration ? (
                <span className="col-span-2 flex flex-wrap gap-x-2 text-xs leading-5 text-muted-foreground tabular-nums">
                  {location ? <span className="wrap-anywhere">{location}</span> : null}
                  {expiration ? (
                    <span className={cn(state === "expired" && "font-semibold text-danger", state === "expiring_soon" && "font-semibold text-warning")}>{expiration}</span>
                  ) : null}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
