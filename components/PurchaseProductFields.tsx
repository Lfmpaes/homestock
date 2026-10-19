"use client";

import { useState, type ReactNode } from "react";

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

  return (
    <>
      {fixedItem ? <input name="itemTypeId" type="hidden" value={itemId} /> : null}
      <div className={fixedItem ? undefined : "form-row"}>
        {fixedItem ? null : (
          <label className="field">
            <span className="label">{itemLabel}</span>
            <select
              className="select"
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
            </select>
          </label>
        )}
        <label className="field">
          <span className="label">{variantLabel}</span>
          <select className="select" name="productVariantId" onChange={(event) => setChoice(event.target.value)} value={choice}>
            {item?.variants.map((variant) => (
              <option key={variant.id} value={variant.id}>
                {variant.label}
              </option>
            ))}
            <option value="new">{newVariantLabel}</option>
          </select>
        </label>
      </div>

      {choice === "new" ? (
        <fieldset className="variant-new-fields form-grid">
          <legend>{newVariantHint}</legend>
          {newVariantFields}
          <label className="checkbox-field">
            <input name="newPreferred" type="checkbox" value="yes" />
            <span>{makeUsualLabel}</span>
          </label>
        </fieldset>
      ) : null}
    </>
  );
}
