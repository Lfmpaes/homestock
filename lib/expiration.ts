import type Database from "better-sqlite3";
import { roundQuantity } from "./inventory.ts";

export const DEFAULT_EXPIRATION_ALERT_DAYS = 7;
export type ExpirationState = "expired" | "expiring_soon" | "fresh" | "none";
export type ExpirationContext = { today: string; alertDays: number };

export function localToday(now = new Date(), timeZone?: string): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit"
  }).format(now);
}

export function getExpirationContext(now = new Date(), options: { alertDays?: number; timeZone?: string | null } = {}): ExpirationContext {
  return { today: localToday(now, options.timeZone ?? undefined), alertDays: options.alertDays ?? DEFAULT_EXPIRATION_ALERT_DAYS };
}

export function calendarDay(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year) return null;
  // Date.UTC treats years 0–99 as 1900–1999. Set the full year explicitly for those dates.
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 100) date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.getTime() / 86400000;
}

export function daysUntil(expirationDate: string | null, today: string): number | null {
  const end = calendarDay(expirationDate);
  const start = calendarDay(today);
  return end === null || start === null ? null : end - start;
}

function stateForDays(days: number | null, alertDays: number): ExpirationState {
  if (days === null) return "none";
  if (days < 0) return "expired";
  return days <= alertDays ? "expiring_soon" : "fresh";
}

export function expirationStateFor(expirationDate: string | null, context: ExpirationContext): ExpirationState {
  return stateForDays(daysUntil(expirationDate, context.today), context.alertDays);
}

export type ItemExpiration = {
  state: ExpirationState;
  nearestExpiration: string | null;
  daysUntilExpiration: number | null;
  expiredQuantity: number;
  expiringSoonQuantity: number;
};

export const NO_EXPIRATION: ItemExpiration = Object.freeze({
  state: "none", nearestExpiration: null, daysUntilExpiration: null, expiredQuantity: 0, expiringSoonQuantity: 0
});

export function getItemExpirations(database: Database.Database, context: ExpirationContext, itemTypeId?: number): Map<number, ItemExpiration> {
  return getExpirationSummary(database, context, itemTypeId).items;
}

// An item can have expired stock and a later purchase that is still usable.
export function getExpirationSummary(database: Database.Database, context: ExpirationContext, itemTypeId?: number) {
  const nearestSoon = new Map<number, string>();
  const rows = database.prepare(
    `SELECT it.id as itemTypeId, ib.expiration_date as expirationDate, ib.quantity
     FROM item_types it
     JOIN product_variants pv ON pv.item_type_id = it.id
     JOIN inventory_batches ib ON ib.product_variant_id = pv.id
     WHERE it.is_archived = 0 AND pv.is_archived = 0 AND ib.quantity > 0 AND ib.expiration_date IS NOT NULL
       ${itemTypeId === undefined ? "" : "AND it.id = ?"}`
  ).iterate(...(itemTypeId === undefined ? [] : [itemTypeId])) as Iterable<{ itemTypeId: number; expirationDate: string; quantity: number }>;

  const items = new Map<number, ItemExpiration>();
  for (const row of rows) {
    const days = daysUntil(row.expirationDate, context.today);
    if (days === null) continue;
    const state = stateForDays(days, context.alertDays);
    const item = items.get(row.itemTypeId) ?? { ...NO_EXPIRATION };
    if (item.daysUntilExpiration === null || days < item.daysUntilExpiration) {
      item.nearestExpiration = row.expirationDate;
      item.daysUntilExpiration = days;
      item.state = state;
    }
    if (state === "expired") item.expiredQuantity = roundQuantity(item.expiredQuantity + row.quantity);
    if (state === "expiring_soon") {
      item.expiringSoonQuantity = roundQuantity(item.expiringSoonQuantity + row.quantity);
      const previous = nearestSoon.get(row.itemTypeId);
      if (!previous || row.expirationDate < previous) nearestSoon.set(row.itemTypeId, row.expirationDate);
    }
    items.set(row.itemTypeId, item);
  }
  return { items, nearestSoon };
}

export type ExpiringItem = ItemExpiration & {
  itemTypeId: number;
  name: string;
  unit: string;
  imagePath: string | null;
  categoryKey: "food" | "cleaning" | "custom";
};

export function getExpiringItems(database: Database.Database, context: ExpirationContext) {
  const expirations = getItemExpirations(database, context);
  const rows = database.prepare(
    `SELECT it.id as itemTypeId, it.name, it.control_unit as unit, it.image_path as imagePath, c.category_key as categoryKey
     FROM item_types it JOIN categories c ON c.id = it.category_id WHERE it.is_archived = 0`
  ).all() as Array<Omit<ExpiringItem, keyof ItemExpiration>>;
  const expired: ExpiringItem[] = [];
  const expiringSoon: ExpiringItem[] = [];
  for (const row of rows) {
    const item = expirations.get(row.itemTypeId);
    if (item?.state === "expired") expired.push({ ...row, ...item });
    if (item?.state === "expiring_soon") expiringSoon.push({ ...row, ...item });
  }
  function byDateThenName(a: ExpiringItem, b: ExpiringItem) {
    return (a.nearestExpiration ?? "").localeCompare(b.nearestExpiration ?? "") || a.name.localeCompare(b.name);
  }
  return { expired: expired.sort(byDateThenName), expiringSoon: expiringSoon.sort(byDateThenName) };
}

export function findUseFirstBatchId(
  batches: Array<{ id: number; quantity: number; expirationDate: string | null; variantArchived: boolean }>,
  context: ExpirationContext
): number | null {
  const stock = batches.filter((batch) => batch.quantity > 0 && !batch.variantArchived);
  if (stock.length < 2) return null;
  let first: { id: number; days: number } | null = null;
  for (const batch of stock) {
    const days = daysUntil(batch.expirationDate, context.today);
    if (days === null || days < 0) continue;
    if (!first || days < first.days || (days === first.days && batch.id < first.id)) first = { id: batch.id, days };
  }
  return first?.id ?? null;
}
