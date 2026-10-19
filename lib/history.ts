import type Database from "better-sqlite3";
import { parseEventDetails, type EventDetails, type InventoryEventType } from "./events.ts";

// Read side of the audit trail: stock movements and non-stock events merged into one newest-first timeline.
// Movements that share an operation id (both sides of a transfer, a consumption spanning batches, a grouped
// undo) are one entry. `HistoryOptions` is the extension point for filters and pagination (WP7): add new
// conditions to the entry query and the page stays correct because paging counts entries, not rows.
// This module must not import `lib/db.ts` so tests can run it on any Database.

export type HistoryOptions = {
  limit?: number;
  offset?: number;
  // Only entries about this item.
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

export function getHistoryEntries(database: Database.Database, options: HistoryOptions = {}): HistoryEntry[] {
  const limit = options.limit ?? 100;
  const offset = options.offset ?? 0;
  const itemTypeId = options.itemTypeId ?? null;

  // Page by entry, newest first. A movement entry is a whole operation, so a page never cuts one in half.
  const heads = database
    .prepare(
      `SELECT kind, entry_key as entryKey FROM (
         SELECT 'movement' AS kind, COALESCE(im.operation_id, 'm' || im.id) AS entry_key,
                MAX(im.created_at) AS created_at, MAX(im.id) AS sort_id
         FROM inventory_movements im
         JOIN product_variants pv ON pv.id = im.product_variant_id
         WHERE (? IS NULL OR pv.item_type_id = ?)
         GROUP BY entry_key
         UNION ALL
         SELECT 'event', CAST(ie.id AS TEXT), ie.created_at, ie.id
         FROM inventory_events ie
         WHERE (? IS NULL OR ie.item_type_id = ?)
       )
       ORDER BY created_at DESC, sort_id DESC, kind ASC
       LIMIT ? OFFSET ?`
    )
    .all(itemTypeId, itemTypeId, itemTypeId, itemTypeId, limit, offset) as Array<{ kind: "movement" | "event"; entryKey: string }>;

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
            (SELECT reversal.id FROM inventory_movements reversal WHERE reversal.reverses_movement_id = im.id) as reversedByMovementId,
            u.display_name as userDisplayName,
            im.created_at as createdAt
          FROM inventory_movements im
          JOIN product_variants pv ON pv.id = im.product_variant_id
          JOIN item_types it ON it.id = pv.item_type_id
          LEFT JOIN users u ON u.id = im.user_id
          LEFT JOIN inventory_batches ib ON ib.id = im.batch_id
          LEFT JOIN storage_locations sl ON sl.id = ib.location_id
          LEFT JOIN inventory_movements original ON original.id = im.reverses_movement_id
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
      canUndo: !reversed && rows.every((row) => row.movementType !== "reversal" && row.batchId !== null && row.reversedByMovementId === null)
    });
  }

  return entries;
}
