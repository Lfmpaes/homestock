"use client";

import { useState } from "react";
import { Field, FormRow } from "@/components/FormField";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";

type InitialStockFieldsProps = {
  labels: { quantity: string; details: string; detailsHint: string; purchaseDate: string; expirationDate: string; unitPrice: string };
  unitField: React.ReactNode;
  /** The restock amounts, between the starting amount and its details. */
  children: React.ReactNode;
};

/** Starting amount of a new item. Its dates and price only apply once there is something in stock. */
export function InitialStockFields({ labels, unitField, children }: InitialStockFieldsProps) {
  const [hasStock, setHasStock] = useState(true);
  const [open, setOpen] = useState(false);

  return (
    <>
      <FormRow short>
        <Field label={labels.quantity}>
          <Input defaultValue="1" inputMode="numeric" min="0" name="quantity" onChange={(event) => setHasStock(Number(event.target.value) > 0)} step="1" type="number" />
        </Field>
        {unitField}
      </FormRow>
      {children}
      {/* Hidden instead of removed, so clearing the amount to type another one keeps the details. */}
      <fieldset className="min-w-0" disabled={!hasStock} hidden={!hasStock}>
        <Collapsible className="rounded-xl bg-surface-low shadow-[inset_0_0_0_1px_var(--border)]" onOpenChange={setOpen} open={open}>
          <CollapsibleTrigger className="min-h-14 rounded-xl px-4 py-2.5 focus-visible:-outline-offset-2">
            <span className="grid min-w-0 gap-0.5">
              {labels.details}
              <span className="text-[13px] leading-5 font-normal text-pretty text-muted-foreground">{labels.detailsHint}</span>
            </span>
          </CollapsibleTrigger>
          {/* The browser cannot point at a wrong value inside a closed section, so it opens first. */}
          <CollapsibleContent className="px-4 pt-1 pb-4" keepMounted onInvalidCapture={() => setOpen(true)}>
            <div className="grid gap-4">
              <FormRow>
                <Field label={labels.purchaseDate}>
                  {/* Starts empty: a closed section must not save a date nobody saw. */}
                  <Input className="tabular-nums" name="purchaseDate" type="date" />
                </Field>
                <Field label={labels.expirationDate}>
                  <Input className="tabular-nums" name="expirationDate" type="date" />
                </Field>
              </FormRow>
              <Field label={labels.unitPrice}>
                <Input className="tabular-nums" inputMode="decimal" min="0" name="unitPrice" step="0.01" type="number" />
              </Field>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </fieldset>
    </>
  );
}
