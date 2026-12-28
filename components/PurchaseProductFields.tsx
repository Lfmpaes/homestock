"use client";

import { useState, type ReactNode } from "react";
import { CheckboxField, Field, FormRow } from "@/components/FormField";
import { Select } from "@/components/ui/select";

export type PurchaseFieldsItem = {
  id: number;
  name: string;
  variants: Array<{ id: number; label: string; preferred: boolean }>;
};

type PurchaseProductFieldsProps = {
  items: PurchaseFieldsItem[];
  initialItemId?: number;
  // The item is already known (for example a shopping list row): send it as a hidden field and only show the brand choice.
  fixedItem?: boolean;
  itemLabel: string;
  variantLabel: string;
  newVariantLabel: string;
  newVariantHint: string;
  makeUsualLabel: string;
  // Server-rendered inline fields for a new brand or version (`VariantFormFields` with the `new` prefix).
  newVariantFields: ReactNode;
};

// The item list, the brand/version list for that item, and the inline form for a new brand or version.
// Without JavaScript the first render still submits the preferred brand or version of the selected item.
function defaultChoice(item: PurchaseFieldsItem | undefined) {
  const variant = item?.variants.find((candidate) => candidate.preferred) ?? item?.variants[0];
  return variant ? String(variant.id) : "new";
}

export function PurchaseProductFields({
  items,
  initialItemId,
  fixedItem = false,
  itemLabel,
  variantLabel,
  newVariantLabel,
  newVariantHint,
  makeUsualLabel,
  newVariantFields
}: PurchaseProductFieldsProps) {
  const initialItem = items.find((item) => item.id === initialItemId) ?? items[0];
  const [itemId, setItemId] = useState(initialItem?.id ?? 0);
  const [choice, setChoice] = useState(defaultChoice(initialItem));
  const item = items.find((candidate) => candidate.id === itemId);

  const variantField = (
    <Field label={variantLabel}>
      <Select name="productVariantId" onChange={(event) => setChoice(event.target.value)} value={choice}>
        {item?.variants.map((variant) => (
          <option key={variant.id} value={variant.id}>
            {variant.label}
          </option>
        ))}
        <option value="new">{newVariantLabel}</option>
      </Select>
    </Field>
  );

  return (
    <>
      {fixedItem ? (
        <>
          <input name="itemTypeId" type="hidden" value={itemId} />
          {variantField}
        </>
      ) : (
        <FormRow>
          <Field label={itemLabel}>
            <Select
              name="itemTypeId"
              onChange={(event) => {
                const nextId = Number(event.target.value);
                setItemId(nextId);
                setChoice(defaultChoice(items.find((candidate) => candidate.id === nextId)));
              }}
              required
              value={itemId}
            >
              {items.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </Select>
          </Field>
          {variantField}
        </FormRow>
      )}

      {choice === "new" ? (
        // 12px corners around 8px controls; the floated legend takes part in the grid.
        <fieldset className="grid min-w-0 gap-4 rounded-xl border border-border bg-surface-low p-4">
          <legend className="float-left text-sm text-pretty text-muted-foreground">{newVariantHint}</legend>
          {newVariantFields}
          <CheckboxField label={makeUsualLabel} name="newPreferred" />
        </fieldset>
      ) : null}
    </>
  );
}
