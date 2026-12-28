"use client";

/**
 * Hidden `q` field for the filter drawer. It copies what is typed in the page's search box when the
 * drawer opens, so applying filters keeps a search that was not submitted yet.
 */
export function InventorySearchCarry({ searchId, defaultValue }: { searchId: string; defaultValue?: string }) {
  return (
    <input
      defaultValue={defaultValue}
      name="q"
      ref={(field) => {
        const search = document.getElementById(searchId);
        if (field && search instanceof HTMLInputElement) field.value = search.value;
      }}
      type="hidden"
    />
  );
}
