"use client";

import { Minus, Plus } from "lucide-react";
import { useFormStatus } from "react-dom";
import { StockGauge } from "@/components/StockGauge";
import { Button } from "@/components/ui/button";
import { adjustItemAction } from "@/lib/actions";
import { statusFor, suggestedQuantity } from "@/lib/stock";
import { cn } from "@/lib/utils";

export type StockLevel = {
  quantity: number;
  target: number | null;
  minimum: number | null;
  /** Translated short unit. */
  unit: string;
  locale: string;
};

type InventoryQuickStepperProps = StockLevel & {
  itemTypeId: number;
  /** Current list query, so an error returns to the same filters. */
  view?: string;
  layout: "card" | "row" | "hero";
  labels: { decrease: string; increase: string; buy: string; settled: Partial<Record<ReturnType<typeof statusFor>, string>>; use?: string; add?: string };
};

/**
 * Amount, gauge, and the two keys that change them. It sits above the stretched card link. The pressed key's
 * own `delta` is what gets posted, and the amount moves right away while the change is being saved.
 */
export function InventoryQuickStepper({ itemTypeId, view, ...level }: InventoryQuickStepperProps) {
  return (
    <form
      action={adjustItemAction}
      className={cn("relative z-10", level.layout === "row" && "pointer-events-none flex items-center gap-3 *:pointer-events-auto @2xl:gap-4")}
    >
      <input name="itemTypeId" type="hidden" value={itemTypeId} />
      {view === undefined ? null : <input name="view" type="hidden" value={view} />}
      <Level {...level} />
    </form>
  );
}

function Level({ layout, quantity: saved, labels, ...level }: Omit<InventoryQuickStepperProps, "itemTypeId" | "view">) {
  const { pending, data } = useFormStatus();
  const delta = pending ? Number(data?.get("delta") ?? 0) : 0;
  const quantity = Math.max(saved + delta, 0);

  const keys = (
    <div className={cn("flex gap-1.5", layout === "card" && "mt-4", layout === "hero" && "mt-7 gap-2.5", layout === "row" && "shrink-0")}>
      <Key delta="-1" disabled={saved <= 0} label={labels.decrease} layout={layout} pending={pending} text={labels.use}>
        <Minus aria-hidden="true" strokeWidth={2.5} />
      </Key>
      <Key delta="1" label={labels.increase} layout={layout} pending={pending} text={labels.add}>
        <Plus aria-hidden="true" strokeWidth={2.5} />
      </Key>
    </div>
  );

  return (
    <>
      <StockReadout {...level} delta={delta} labels={labels} layout={layout} quantity={quantity} />
      {keys}
    </>
  );
}

/** Amount and gauge without the keys, also used on its own for archived items. */
export function StockReadout({ quantity, target, minimum, unit, locale, layout, labels, delta = 0 }: StockLevel & Pick<InventoryQuickStepperProps, "layout" | "labels"> & { delta?: number }) {
  const status = statusFor(quantity, target, minimum);
  const buy = suggestedQuantity(quantity, target);
  const hero = layout === "hero";
  // Binary fractions like 0.6 - 1 + 1 would print a long tail.
  const amount = Number(quantity.toFixed(3)).toLocaleString(locale);
  const hint = labels.buy && buy > 0 ? `${labels.buy} ${Number(buy.toFixed(3)).toLocaleString(locale)}` : labels.settled[status];

  return (
    <div className={cn("min-w-0", layout === "row" && "w-24 @2xl:w-28 @4xl:w-36")}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="flex min-w-0 items-baseline gap-1 text-muted-foreground tabular-nums">
          <span className={cn("figures inline-block shrink-0 overflow-hidden text-foreground", hero ? "text-7xl leading-[0.95]" : layout === "row" ? "text-xl leading-6" : "text-[1.75rem] leading-8")}>
            <span className={cn("inline-block", delta > 0 ? "animate-roll-up" : delta < 0 && "animate-roll-down")} key={amount}>{amount}</span>
          </span>{" "}
          <span className={cn("truncate", hero ? "text-lg font-medium" : "text-xs font-medium")}>
            {target === null ? unit : `/ ${target.toLocaleString(locale)} ${unit}`}
          </span>
        </p>
        {hint && layout !== "row" ? (
          <p className={cn("shrink-0 font-medium", hero ? "text-base" : "text-xs max-[22.5rem]:hidden", buy > 0 ? "text-foreground" : "text-muted-foreground")}>{hint}</p>
        ) : null}
      </div>
      <StockGauge className={hero ? "mt-3 h-4 gap-1" : "mt-1.5"} minimum={minimum} quantity={quantity} status={status} target={target} />
    </div>
  );
}

function Key({ delta, disabled = false, pending, label, text, layout, children }: {
  delta: "-1" | "1";
  disabled?: boolean;
  pending: boolean;
  label: string;
  text?: string;
  layout: InventoryQuickStepperProps["layout"];
  children: React.ReactNode;
}) {
  return (
    // Stays focusable while disabled, so keyboard users keep their place after each change.
    <Button
      aria-label={layout === "hero" ? undefined : label}
      className={cn(
        "active:translate-y-px active:scale-[0.96] active:shadow-none",
        layout === "row" ? "size-11 rounded-full p-0" : "min-w-0 flex-1 rounded-xl px-2",
        layout === "hero" && "min-h-14 text-base",
        // A tap only waits for the server for a moment; dimming the keys each time would make them flicker.
        pending && !disabled && "disabled:opacity-100 data-disabled:opacity-100"
      )}
      disabled={disabled || pending}
      focusableWhenDisabled
      name="delta"
      type="submit"
      value={delta}
      variant="outline"
    >
      {children}
      {layout === "hero" ? <span className="truncate">{text}</span> : null}
    </Button>
  );
}
