import type Database from "better-sqlite3";

// Non-stock audit trail (WP3). Stock changes are inventory movements; everything else the household changes
// about its products (targets, minimums, item and brand details, batch details) is an inventory event.
// Events are append-only and read-only in the UI. Call `recordInventoryEvent` inside the same transaction as
// the change it describes. This module must not import `lib/db.ts` so tests can run it on any Database.

export type InventoryEventType =
  | "item_updated"
  | "item_archived"
  | "item_restored"
  | "variant_created"
  | "variant_updated"
  | "variant_archived"
  | "variant_restored"
  | "variant_preferred"
  | "batch_updated";

export type EventValue = string | number | null;

export type EventChange = {
  // Stable field key such as `target` or `expirationDate`; translated at display time.
  field: string;
  from: EventValue;
  to: EventValue;
};

export type EventDetails = {
  // Readable name of the thing that changed (for example the brand or version), captured when it happened.
  subject?: string | null;
  changes?: EventChange[];
  // True when the app made the change on its own, such as moving the usual choice after an archive.
  automatic?: boolean;
};

export type RecordEventInput = {
  // User responsible for the change; null for system writes.
  userId: number | null;
  itemTypeId: number;
  productVariantId?: number | null;
  batchId?: number | null;
  eventType: InventoryEventType;
  details?: EventDetails;
};

export function recordInventoryEvent(database: Database.Database, input: RecordEventInput) {
  database
    .prepare(
      `INSERT INTO inventory_events (user_id, item_type_id, product_variant_id, batch_id, event_type, details)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.userId,
      input.itemTypeId,
      input.productVariantId ?? null,
      input.batchId ?? null,
      input.eventType,
      JSON.stringify(input.details ?? {})
    );
}

function normalize(value: EventValue | undefined): EventValue {
  if (value === undefined) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  return value;
}

// Keeps only the fields whose value actually changed. Empty strings and null count as the same "not set".
export function diffChanges(fields: Record<string, { from: EventValue | undefined; to: EventValue | undefined }>) {
  const changes: EventChange[] = [];
  for (const [field, { from, to }] of Object.entries(fields)) {
    const before = normalize(from);
    const after = normalize(to);
    if (before !== after) changes.push({ field, from: before, to: after });
  }
  return changes;
}

export function parseEventDetails(raw: string): EventDetails {
  try {
    const parsed = JSON.parse(raw) as EventDetails;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
