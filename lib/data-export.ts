import type { createTranslator } from "./i18n.ts";
import type { InventoryItem } from "./inventory-query.ts";
import type Database from "better-sqlite3";
import { toCsv, type CsvCell } from "./csv.ts";

export const itemColumns = [
  "name", "category", "subcategory", "unit", "current_quantity", "target_quantity", "minimum_quantity",
  "location", "brand", "commercial_name", "variant_name", "package_size", "package_unit", "barcode",
  "expiration_date", "unit_price", "notes"
];

export function importTemplateCsv() {
  return toCsv([itemColumns, ["Rice", "Food", "Pantry Staples", "package", 2, 4, 1, "Pantry", "Harvest",
    "Long grain rice", "Brown", 1, "kg", "", "2030-06-30", 3.5, "For soups, salads and sides"]]);
}

const product = "i.name AS item, v.brand, v.commercial_name, v.variant_name";
const joinProduct = "JOIN product_variants v ON v.id = b.product_variant_id JOIN item_types i ON i.id = v.item_type_id";
const queries = {
  variants: `SELECT ${product}, v.package_size, v.package_unit, v.barcode, v.preferred, v.is_archived AS archived,
    v.notes, CASE WHEN v.is_archived THEN 0 ELSE coalesce(sum(b.quantity), 0) END AS active_quantity
    FROM product_variants v JOIN item_types i ON i.id = v.item_type_id
    LEFT JOIN inventory_batches b ON b.product_variant_id = v.id GROUP BY v.id ORDER BY v.id`,
  batches: `SELECT b.id, ${product}, l.name AS location, b.quantity, b.purchase_date, b.expiration_date,
    b.unit_price, b.currency, b.notes FROM inventory_batches b ${joinProduct}
    LEFT JOIN storage_locations l ON l.id = b.location_id ORDER BY b.id`,
  movements: `SELECT b.id, b.created_at, ${product}, b.batch_id, b.movement_type, b.quantity_delta,
    b.quantity_before, b.quantity_after, b.reason, b.user_id, u.display_name AS user,
    b.operation_id, b.reverses_movement_id FROM inventory_movements b ${joinProduct}
    LEFT JOIN users u ON u.id = b.user_id ORDER BY b.id`,
  events: `SELECT e.id, e.created_at, ${product}, e.batch_id, e.event_type, e.user_id, u.display_name AS user, e.details
    FROM inventory_events e JOIN item_types i ON i.id = e.item_type_id
    LEFT JOIN product_variants v ON v.id = e.product_variant_id LEFT JOIN users u ON u.id = e.user_id ORDER BY e.id`
};

export function exportDataCsv(database: Database.Database, kind: keyof typeof queries) {
  const statement = database.prepare(queries[kind]);
  return toCsv([statement.columns().map(column => column.name), ...statement.raw().all() as CsvCell[][]]);
}

export function inventoryCsv(rows: InventoryItem[], { t, text: translate, unitLabel }: ReturnType<typeof createTranslator>) {
  const body = rows.map((row) => [
    row.name,
    translate(row.categoryName),
    row.currentQuantity,
    row.targetQuantity,
    row.minimumQuantity,
    unitLabel(row.unit),
    t.status[row.status]
  ]);

  return toCsv([t.csv.header, ...body]);
}
