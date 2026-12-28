import type Database from "better-sqlite3";
import { getExpirationSummary } from "./expiration.ts";
import { householdExpirationContext } from "./preferences.ts";
import { statusFor } from "./stock.ts";

const kinds = ["expired", "expiring_soon", "out_of_stock", "low"] as const;
type Alert = {
  kind: typeof kinds[number];
  itemTypeId: number;
  name: string;
  quantity: number;
  unit: string;
  expirationDate: string | null;
};

export function getNotifications(database: Database.Database, now = new Date()) {
  const { items, nearestSoon } = getExpirationSummary(database, householdExpirationContext(database, now));
  const rows = database.prepare(`
    SELECT it.id AS itemTypeId, it.name, it.control_unit AS unit, it.minimum_quantity AS minimum,
      COALESCE(SUM(ib.quantity), 0) AS quantity
    FROM item_types it
    LEFT JOIN product_variants pv ON pv.item_type_id = it.id AND pv.is_archived = 0
    LEFT JOIN inventory_batches ib ON ib.product_variant_id = pv.id
    WHERE it.is_archived = 0 AND it.notifications_enabled = 1 GROUP BY it.id
  `).iterate() as Iterable<{ itemTypeId: number; name: string; unit: string; minimum: number | null; quantity: number }>;
  const alerts: Alert[] = [];
  for (const { minimum, ...item } of rows) {
    const expiry = items.get(item.itemTypeId);
    if (expiry?.state === "expired") {
      alerts.push({ ...item, kind: "expired", expirationDate: expiry.nearestExpiration, quantity: expiry.expiredQuantity });
    }
    const soon = nearestSoon.get(item.itemTypeId);
    if (expiry && soon) {
      alerts.push({ ...item, kind: "expiring_soon", expirationDate: soon, quantity: expiry.expiringSoonQuantity });
    }
    const status = statusFor(item.quantity, null, minimum);
    if (status === "low" || status === "out_of_stock") alerts.push({ ...item, kind: status, expirationDate: null });
  }
  return alerts.sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind) ||
    (a.expirationDate ?? "").localeCompare(b.expirationDate ?? "") || a.name.localeCompare(b.name) || a.itemTypeId - b.itemTypeId);
}
