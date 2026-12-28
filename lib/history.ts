import type Database from "better-sqlite3";
import { parseEventDetails, type EventDetails, type InventoryEventType } from "./events.ts";

// Read side of the audit trail: stock movements and non-stock events merged into one newest-first timeline.
// Movements that share an operation id (both sides of a transfer, a consumption spanning batches, a grouped
// undo) are one entry. `HistoryOptions` is the extension point for filters and pagination (WP7): add new
// conditions to the entry query and the page stays correct because paging counts entries, not rows.
// This module must not import `lib/db.ts` so tests can run it on any Database.

export type HistoryOptions = {
  timeZone?: string | null;
  limit?: number;
  offset?: number;
  page?: number;
  category?: number;
  type?: typeof historyTypes[number];
  from?: string;
  to?: string;
  entry?: string;
  itemTypeId?: number;
};

export type HistoryMovementRow = {
  id: number;
  batchId: number | null;
  operationId: string | null;
  productName: string;
  locationName: string | null;
  movementType: string;
  quantityDelta: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string | null;
  reversesMovementId: number | null;
  // Movement type of the original, for reversal rows.
  reversesType: string | null;
  reversedByMovementId: number | null;
};

type HistoryEntryBase = {
  key: string;
  createdAt: string;
  itemTypeId: number;
  itemName: string;
  userDisplayName: string | null;
};

export type HistoryMovementEntry = HistoryEntryBase & {
  kind: "movement";
  // Set when the rows form an operation; undo then targets the whole operation.
  operationId: string | null;
  movementType: string;
  rows: HistoryMovementRow[];
  // Every row was already reversed by a later compensating movement.
  reversed: boolean;
  reversesEntryKey: string | null;
  reversedByEntryKey: string | null;
  // Undo is offered for this entry. The undo itself can still be refused (for example when stock was used).
  canUndo: boolean;
};

export type HistoryEventEntry = HistoryEntryBase & {
  kind: "event";
  eventId: number;
  eventType: InventoryEventType | string;
  productName: string | null;
  details: EventDetails;
};

export type HistoryEntry = HistoryMovementEntry | HistoryEventEntry;

type MovementQueryRow = HistoryMovementRow & {
  entryKey: string;
  reversesEntryKey: string | null;
  reversedByEntryKey: string | null;
  itemTypeId: number;
  itemName: string;
  userDisplayName: string | null;
  createdAt: string;
};

type EventQueryRow = {
  id: number;
  itemTypeId: number;
  itemName: string;
  eventType: string;
  productName: string | null;
  details: string;
  userDisplayName: string | null;
  createdAt: string;
};

const productNameSql = `TRIM(COALESCE(pv.brand || ' ', '') || pv.commercial_name || COALESCE(' ' || pv.variant_name, ''))`;

export const historyUndoErrors = new Map([
  ["undoFailed", "This change cannot be undone."],
  ["alreadyUndone", "This change was already undone."],
  ["insufficientStock", "Some of this stock was already used or moved, so this change cannot be undone."],
  ["archivedItem", "Restore this item before changing its stock."],
  ["archivedBrand", "Restore this brand or version before changing its stock."]
]);

export function historyUndoCode(message: string) {
  for (const [code, description] of historyUndoErrors) {
    if (description === message) return code;
  }
  return "undoFailed";
}

export const historyTypes = [
  "initial_stock", "purchase", "shopping_confirmed", "quick_add", "quick_consume", "correction",
  "finished", "discarded", "expired", "transfer", "reversal", "events"
] as const;

function civilDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return;
  const date = new Date(value + "T00:00:00Z");
  if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(value)) return value;
}

function positive(value?: number) {
  return value && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

export function parseHistoryView(query: URLSearchParams): HistoryOptions {
  return {
    itemTypeId: positive(Number(query.get("item"))),
    category: positive(Number(query.get("category"))),
    type: historyTypes.find((type) => type === query.get("type")),
    from: civilDate(query.get("from") ?? undefined),
    to: civilDate(query.get("to") ?? undefined),
    entry: query.get("entry") || undefined,
    page: positive(Number(query.get("page")))
  };
}

export function historyQuery(view: HistoryOptions) {
  const { itemTypeId: item, category, type, from, to, entry, page } = view;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ item, category, type, from, to, entry, page })) {
    if (value && !(key === "page" && value === 1)) query.set(key, String(value));
  }
  return query.toString();
}

export function historyChoices(database: Database.Database) {
  type Choice = { id: number; name: string };
  return {
    items: database.prepare("SELECT id, name FROM item_types ORDER BY name COLLATE NOCASE").all() as Choice[],
    categories: database.prepare("SELECT id, name FROM categories ORDER BY name COLLATE NOCASE").all() as Choice[]
  };
}

// Group first so filters, counts and offsets all refer to complete entries.
// SQLite CURRENT_TIMESTAMP is UTC. Convert to the server's calendar before comparing dates.
// Find the first UTC second of a civil day, including days with a midnight DST transition.
function dayBoundary(day: string, zone: Intl.DateTimeFormat, after: boolean) {
  const midnight = Date.parse(day + "T00:00:00Z") / 1000;
  let low = midnight - 86400;
  let high = midnight + 2 * 86400;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const localDay = zone.format(middle * 1000);
    if (localDay < day || (after && localDay === day)) low = middle + 1;
    else high = middle;
  }
  return low;
}

function entryQuery(options: HistoryOptions) {
  const start = civilDate(options.from);
  const end = civilDate(options.to);
  const zone = new Intl.DateTimeFormat("sv-SE", {
    timeZone: options.timeZone ?? undefined, year: "numeric", month: "2-digit", day: "2-digit"
  });
  const sql = `
    SELECT h.* FROM (
      SELECT 'movement' AS kind, COALESCE(im.operation_id, 'm' || im.id) AS entryKey,
             MAX(im.created_at) AS created_at, MAX(im.id) AS sort_id, pv.item_type_id,
             CASE WHEN im.movement_type IN ('transfer_in', 'transfer_out') THEN 'transfer'
                  ELSE im.movement_type END AS activity
      FROM inventory_movements im
      JOIN product_variants pv ON pv.id = im.product_variant_id
      WHERE (@item IS NULL OR pv.item_type_id = @item)
      GROUP BY entryKey
      UNION ALL
      SELECT 'event', CAST(ie.id AS TEXT), ie.created_at, ie.id, ie.item_type_id, 'events'
      FROM inventory_events ie
      WHERE (@item IS NULL OR ie.item_type_id = @item)
    ) h
    JOIN item_types it ON it.id = h.item_type_id
    JOIN categories c ON c.id = it.category_id
    WHERE (@category IS NULL OR c.id = @category OR c.parent_category_id = @category)
      AND (@type IS NULL OR h.activity = @type)
      AND (@start IS NULL OR unixepoch(h.created_at) >= @start)
      AND (@end IS NULL OR unixepoch(h.created_at) < @end)
      AND (@entry IS NULL OR h.kind || '-' || h.entryKey = @entry)`;
  const params = {
    item: options.itemTypeId ?? null, category: options.category ?? null,
    type: options.type ?? null, entry: options.entry ?? null,
    start: start ? dayBoundary(start, zone, false) : null, end: end ? dayBoundary(end, zone, true) : null
  };
  return { sql, params };
}

export function getHistoryPage(database: Database.Database, options: HistoryOptions = {}) {
  const { sql, params } = entryQuery(options);
  const totalCount = database.prepare(`SELECT COUNT(*) FROM (${sql})`).pluck().get(params) as number;
  const limit = positive(options.limit) ?? 25;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const page = Math.min(positive(options.page) ?? 1, totalPages);
  const entries = getHistoryEntries(database, { ...options, limit, offset: (page - 1) * limit });
  return { entries, totalCount, page, totalPages };
}

export function getHistoryEntries(database: Database.Database, options: HistoryOptions = {}): HistoryEntry[] {
  const { sql, params } = entryQuery(options);
  const heads = database
    .prepare(`${sql} ORDER BY h.created_at DESC, h.sort_id DESC, h.kind ASC LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit: options.limit ?? 100, offset: options.offset ?? 0 }) as Array<{
      kind: "movement" | "event";
      entryKey: string;
    }>;

  const movementKeys = heads.filter((head) => head.kind === "movement").map((head) => head.entryKey);
  const eventIds = heads.filter((head) => head.kind === "event").map((head) => Number(head.entryKey));

  const movementRows = movementKeys.length
    ? (database
        .prepare(
          `SELECT
            im.id,
            COALESCE(im.operation_id, 'm' || im.id) as entryKey,
            im.operation_id as operationId,
            im.batch_id as batchId,
            pv.item_type_id as itemTypeId,
            it.name as itemName,
            ${productNameSql} as productName,
            sl.name as locationName,
            im.movement_type as movementType,
            im.quantity_delta as quantityDelta,
            im.quantity_before as quantityBefore,
            im.quantity_after as quantityAfter,
            im.reason,
            im.reverses_movement_id as reversesMovementId,
            original.movement_type as reversesType,
            reversal.id as reversedByMovementId,
            'movement-' || COALESCE(original.operation_id, 'm' || original.id) as reversesEntryKey,
            'movement-' || COALESCE(reversal.operation_id, 'm' || reversal.id) as reversedByEntryKey,
            u.display_name as userDisplayName,
            im.created_at as createdAt
          FROM inventory_movements im
          JOIN product_variants pv ON pv.id = im.product_variant_id
          JOIN item_types it ON it.id = pv.item_type_id
          LEFT JOIN users u ON u.id = im.user_id
          LEFT JOIN inventory_batches ib ON ib.id = im.batch_id
          LEFT JOIN storage_locations sl ON sl.id = ib.location_id
          LEFT JOIN inventory_movements original ON original.id = im.reverses_movement_id
          LEFT JOIN inventory_movements reversal ON reversal.reverses_movement_id = im.id
          WHERE COALESCE(im.operation_id, 'm' || im.id) IN (${movementKeys.map(() => "?").join(", ")})
          ORDER BY im.id ASC`
        )
        .all(...movementKeys) as MovementQueryRow[])
    : [];

  const eventRows = eventIds.length
    ? (database
        .prepare(
          `SELECT
            ie.id,
            ie.item_type_id as itemTypeId,
            it.name as itemName,
            ie.event_type as eventType,
            CASE WHEN pv.id IS NULL THEN NULL ELSE ${productNameSql} END as productName,
            ie.details,
            u.display_name as userDisplayName,
            ie.created_at as createdAt
          FROM inventory_events ie
          JOIN item_types it ON it.id = ie.item_type_id
          LEFT JOIN product_variants pv ON pv.id = ie.product_variant_id
          LEFT JOIN users u ON u.id = ie.user_id
          WHERE ie.id IN (${eventIds.map(() => "?").join(", ")})`
        )
        .all(...eventIds) as EventQueryRow[])
    : [];

  const rowsByKey = new Map<string, MovementQueryRow[]>();
  for (const row of movementRows) rowsByKey.set(row.entryKey, [...(rowsByKey.get(row.entryKey) ?? []), row]);
  const eventsById = new Map(eventRows.map((row) => [row.id, row]));

  const entries: HistoryEntry[] = [];
  for (const head of heads) {
    if (head.kind === "event") {
      const row = eventsById.get(Number(head.entryKey));
      if (!row) continue;
      entries.push({
        kind: "event",
        key: `event-${row.id}`,
        eventId: row.id,
        createdAt: row.createdAt,
        itemTypeId: row.itemTypeId,
        itemName: row.itemName,
        userDisplayName: row.userDisplayName,
        eventType: row.eventType,
        productName: row.productName,
        details: parseEventDetails(row.details)
      });
      continue;
    }

    const rows = rowsByKey.get(head.entryKey);
    if (!rows?.length) continue;
    const first = rows[0];
    const reversed = rows.every((row) => row.reversedByMovementId !== null);
    entries.push({
      kind: "movement",
      key: `movement-${head.entryKey}`,
      createdAt: rows[rows.length - 1].createdAt,
      itemTypeId: first.itemTypeId,
      itemName: first.itemName,
      userDisplayName: first.userDisplayName,
      operationId: first.operationId,
      movementType: first.movementType,
      rows: rows.map((row) => ({
        id: row.id,
        batchId: row.batchId,
        operationId: row.operationId,
        productName: row.productName,
        locationName: row.locationName,
        movementType: row.movementType,
        quantityDelta: row.quantityDelta,
        quantityBefore: row.quantityBefore,
        quantityAfter: row.quantityAfter,
        reason: row.reason,
        reversesMovementId: row.reversesMovementId,
        reversesType: row.reversesType,
        reversedByMovementId: row.reversedByMovementId
      })),
      reversed,
      reversesEntryKey: first.reversesEntryKey,
      reversedByEntryKey: first.reversedByEntryKey,
      canUndo: !reversed && rows.every((row) => row.movementType !== "reversal" && row.batchId !== null && row.reversedByMovementId === null)
    });
  }

  return entries;
}
