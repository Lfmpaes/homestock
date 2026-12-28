/** How this device shows the inventory. A cookie, like the language, so the server can render it. */
export type InventoryLayout = "grid" | "list";
export const inventoryLayoutCookie = "homestock_inventory_layout";

export function inventoryLayoutFrom(value: string | undefined): InventoryLayout {
  return value === "list" ? "list" : "grid";
}
