"use client";

import { Minus, Plus } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { adjustItemAction } from "@/lib/actions";
import { cn } from "@/lib/utils";

type InventoryQuickStepperProps = {
  itemTypeId: number;
  /** Current list query, so an error returns to the same filters. */
  view?: string;
  canDecrease: boolean;
  decreaseLabel: string;
  increaseLabel: string;
};

/** Sits above the stretched card link. The pressed button's own `delta` is what gets posted. */
export function InventoryQuickStepper({ itemTypeId, view, canDecrease, decreaseLabel, increaseLabel }: InventoryQuickStepperProps) {
  return (
    <form action={adjustItemAction} className="relative z-10 flex shrink-0 rounded-lg border border-input/50 bg-surface">
      <input name="itemTypeId" type="hidden" value={itemTypeId} />
      {view === undefined ? null : <input name="view" type="hidden" value={view} />}
      <StepButton className="rounded-r-none" delta="-1" disabled={!canDecrease} label={decreaseLabel}>
        <Minus aria-hidden="true" strokeWidth={2} />
      </StepButton>
      <span aria-hidden="true" className="my-2.5 w-px bg-input/40" />
      <StepButton className="rounded-l-none" delta="1" label={increaseLabel}>
        <Plus aria-hidden="true" strokeWidth={2} />
      </StepButton>
    </form>
  );
}

function StepButton({ className, delta, disabled = false, label, children }: {
  className: string;
  delta: "-1" | "1";
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    // Stays focusable while disabled, so keyboard users keep their place after each change.
    <Button
      aria-label={label}
      className={cn("h-11 w-10 rounded-[7px] border-0 p-0 text-primary hover:text-primary pointer-coarse:w-11", className)}
      disabled={disabled || pending}
      focusableWhenDisabled
      name="delta"
      type="submit"
      value={delta}
      variant="ghost"
    >
      {children}
    </Button>
  );
}
