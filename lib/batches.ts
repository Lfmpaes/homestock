import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { diffChanges, recordInventoryEvent } from "./events.ts";
import { InventoryMutationError, roundQuantity } from "./inventory.ts";
import { variantDisplayName } from "./variants.ts";

// Batch-level stock changes: exact-amount corrections, finishing, disposal, transfers between storage spots,
// reversals, and batch detail edits. Rules (see docs/agents/domain.md):
// - Every quantity change is an inventory movement written in the same transaction as the batch update.
//   Movements are never edited or deleted; a mistake is undone with a compensating `reversal` movement.
// - Movement before/after values are item-level totals (active brands and versions), sequential per row.
// - A batch never changes its storage spot. Moving stock moves quantity into a batch at the destination.
// - Batches of archived brands or versions and of archived items stay readable but cannot be changed.
// This module must not import `lib/db.ts` so tests can run it on any Database.

const maxReasonLength = 200;
const maxNotesLength = 1000;

export type DisposalKind = "discarded" | "expired";

type BatchState = {
  id: number;
  productVariantId: number;
  itemTypeId: number;
  locationId: number | null;
  quantity: number;
  purchaseDate: string | null;
  expirationDate: string | null;
  unitPrice: number | null;
  currency: string | null;
  notes: string | null;
  variantArchived: boolean;
  itemArchived: boolean;
  brand: string | null;
  commercialName: string;
  variantName: string | null;
};

export type ItemBatch = {
  id: number;
  productVariantId: number;
  brand: string | null;
  commercialName: string;
  variantName: string | null;
  packageSize: string | null;
  packageUnit: string | null;
  variantArchived: boolean;
  locationId: number | null;
  locationName: string | null;
  quantity: number;
  purchaseDate: string | null;
  expirationDate: string | null;
  unitPrice: number | null;
  currency: string | null;
  notes: string | null;
};

function loadBatch(database: Database.Database, batchId: number) {
  if (!Number.isInteger(batchId) || batchId <= 0) throw new InventoryMutationError("Stock not found.");
  const row = database
    .prepare(
      `SELECT ib.id, ib.product_variant_id as productVariantId, pv.item_type_id as itemTypeId, ib.location_id as locationId,
              ib.quantity, ib.purchase_date as purchaseDate, ib.expiration_date as expirationDate, ib.unit_price as unitPrice,
              ib.currency, ib.notes, pv.is_archived as variantArchived, it.is_archived as itemArchived,
              pv.brand, pv.commercial_name as commercialName, pv.variant_name as variantName
       FROM inventory_batches ib
       JOIN product_variants pv ON pv.id = ib.product_variant_id
       JOIN item_types it ON it.id = pv.item_type_id
       WHERE ib.id = ?`
    )
    .get(batchId) as (Omit<BatchState, "variantArchived" | "itemArchived"> & { variantArchived: number; itemArchived: number }) | undefined;
  if (!row) throw new InventoryMutationError("Stock not found.");

  return { ...row, variantArchived: row.variantArchived === 1, itemArchived: row.itemArchived === 1 } as BatchState;
}

function requireChangeable(batch: BatchState) {
  if (batch.itemArchived) throw new InventoryMutationError("Restore this item before changing its stock.");
  if (batch.variantArchived) throw new InventoryMutationError("Restore this brand or version before changing its stock.");
}

// Item-level total as the app counts it: batches of active brands and versions only.
function itemTotal(database: Database.Database, itemTypeId: number) {
  const row = database
    .prepare(
      `SELECT COALESCE(SUM(ib.quantity), 0) as quantity
       FROM product_variants pv
       JOIN inventory_batches ib ON ib.product_variant_id = pv.id
       WHERE pv.item_type_id = ? AND pv.is_archived = 0`
    )
    .get(itemTypeId) as { quantity: number };
  return roundQuantity(row.quantity);
}

function cleanQuantity(value: number, options: { allowZero: boolean }) {
  if (!Number.isFinite(value)) throw new InventoryMutationError("Enter a number for the amount.");
  if (value < 0 || (value === 0 && !options.allowZero)) {
    throw new InventoryMutationError(options.allowZero ? "The amount must be zero or more." : "The amount must be greater than zero.");
  }
  if (roundQuantity(value) !== value) throw new InventoryMutationError("Use at most 3 decimal places.");
  return value;
}

// Corrections default to requiring a written reason. Finishing, disposal, and undo do not: their movement type already says
// what happened, so the reason is an optional note.
function cleanReason(reason: string | null | undefined, options: { required: boolean }) {
  const trimmed = reason?.trim() ?? "";
  if (!trimmed) {
    if (options.required) throw new InventoryMutationError("Add a reason for this change.");
    return null;
  }
  if (trimmed.length > maxReasonLength) throw new InventoryMutationError("Reasons must be 200 characters or fewer.");
  return trimmed;
}

type MovementInput = {
  batchId: number;
  delta: number;
  movementType: string;
  reason: string | null;
  userId: number | null;
  operationId?: string | null;
  reversesMovementId?: number | null;
  shortageMessage?: string;
};

// The single write path for batch quantity changes in this module: updates the batch and records the
// movement with the item total before and after. Call it once per row; sequential calls give sequential totals.
function applyMovement(database: Database.Database, input: MovementInput) {
  const batch = loadBatch(database, input.batchId);
  requireChangeable(batch);
  const delta = roundQuantity(input.delta);
  if (!Number.isFinite(delta) || delta === 0) throw new InventoryMutationError("The amount must be greater than zero.");

  const nextQuantity = roundQuantity(batch.quantity + delta);
  if (nextQuantity < 0) throw new InventoryMutationError(input.shortageMessage ?? "Stock cannot go below zero.");

  const before = itemTotal(database, batch.itemTypeId);
  const after = roundQuantity(before + delta);

  database.prepare("UPDATE inventory_batches SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(nextQuantity, batch.id);
  const result = database
    .prepare(
      `INSERT INTO inventory_movements
        (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason, user_id,
         operation_id, reverses_movement_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      batch.productVariantId,
      batch.id,
      input.movementType,
      delta,
      before,
      after,
      input.reason,
      input.userId,
      input.operationId ?? null,
      input.reversesMovementId ?? null
    );

  return { movementId: Number(result.lastInsertRowid), batch, before, after };
}

// Sets the exact amount in a batch (counting what is really there). Writes a `correction` movement whose
// delta is new - old, with a configurable reason requirement.
export function setBatchQuantity(
  database: Database.Database,
  input: { batchId: number; quantity: number; requireReason?: boolean; reason: string | null; userId: number | null }
) {
  const quantity = cleanQuantity(input.quantity, { allowZero: true });
  const reason = cleanReason(input.reason, { required: input.requireReason ?? true });

  return database.transaction(() => {
    const batch = loadBatch(database, input.batchId);
    requireChangeable(batch);
    const delta = roundQuantity(quantity - batch.quantity);
    if (delta === 0) throw new InventoryMutationError("The amount is already that number.");

    const result = applyMovement(database, { batchId: batch.id, delta, movementType: "correction", reason, userId: input.userId });
    return { before: result.before, after: result.after, appliedDelta: delta };
  })();
}

// "Mark as finished": consumes whatever is left in the batch with a distinct `finished` movement.
export function finishBatch(database: Database.Database, input: { batchId: number; reason?: string | null; userId: number | null }) {
  const reason = cleanReason(input.reason, { required: false });

  return database.transaction(() => {
    const batch = loadBatch(database, input.batchId);
    requireChangeable(batch);
    if (batch.quantity <= 0) throw new InventoryMutationError("There is nothing left to finish here.");

    const result = applyMovement(database, { batchId: batch.id, delta: -batch.quantity, movementType: "finished", reason, userId: input.userId });
    return { before: result.before, after: result.after, appliedDelta: -batch.quantity };
  })();
}

// Throws away (`discarded`) or writes off (`expired`) part or all of a batch.
export function disposeBatchStock(
  database: Database.Database,
  input: { batchId: number; quantity: number; kind: DisposalKind; reason?: string | null; userId: number | null }
) {
  if (input.kind !== "discarded" && input.kind !== "expired") throw new InventoryMutationError("Choose thrown away or expired.");
  const quantity = cleanQuantity(input.quantity, { allowZero: false });
  const reason = cleanReason(input.reason, { required: false });

  return database.transaction(() => {
    const result = applyMovement(database, {
      batchId: input.batchId,
      delta: -quantity,
      movementType: input.kind,
      reason,
      userId: input.userId,
      shortageMessage: "The amount is more than what is in stock here."
    });
    return { before: result.before, after: result.after, appliedDelta: -quantity };
  })();
}

// Moves part or all of a batch to another storage spot. The batch itself never changes spot: the quantity
// moves into a batch at the destination that carries the same brand or version, purchase date, expiration,
// price, and notes (an identical batch already there is reused, otherwise a new one is created). Writes a
// `transfer_out` and a `transfer_in` movement under one operation id, so the item total is the same afterwards.
export function transferBatchStock(
  database: Database.Database,
  input: { batchId: number; toLocationId: number; quantity: number; userId: number | null }
) {
  const quantity = cleanQuantity(input.quantity, { allowZero: false });

  return database.transaction(() => {
    const source = loadBatch(database, input.batchId);
    requireChangeable(source);
    if (quantity > source.quantity) throw new InventoryMutationError("The amount is more than what is in stock here.");

    const destination = database
      .prepare("SELECT id FROM storage_locations WHERE id = ? AND is_archived = 0")
      .get(input.toLocationId) as { id: number } | undefined;
    if (!destination) throw new InventoryMutationError("Choose an active storage spot.");
    if (destination.id === source.locationId) throw new InventoryMutationError("Choose a different storage spot.");

    const existing = database
      .prepare(
        `SELECT id FROM inventory_batches
         WHERE product_variant_id = ? AND location_id = ? AND id <> ?
           AND purchase_date IS ? AND expiration_date IS ? AND unit_price IS ? AND currency IS ? AND notes IS ?
         ORDER BY id ASC LIMIT 1`
      )
      .get(
        source.productVariantId,
        destination.id,
        source.id,
        source.purchaseDate,
        source.expirationDate,
        source.unitPrice,
        source.currency,
        source.notes
      ) as { id: number } | undefined;
    const destinationBatchId =
      existing?.id ??
      Number(
        database
          .prepare(
            `INSERT INTO inventory_batches
              (product_variant_id, location_id, quantity, purchase_date, expiration_date, unit_price, currency, notes)
             VALUES (?, ?, 0, ?, ?, ?, ?, ?)`
          )
          .run(source.productVariantId, destination.id, source.purchaseDate, source.expirationDate, source.unitPrice, source.currency, source.notes)
          .lastInsertRowid
      );

    const operationId = randomUUID();
    const out = applyMovement(database, {
      batchId: source.id,
      delta: -quantity,
      movementType: "transfer_out",
      reason: null,
      userId: input.userId,
      operationId
    });
    const into = applyMovement(database, {
      batchId: destinationBatchId,
      delta: quantity,
      movementType: "transfer_in",
      reason: null,
      userId: input.userId,
      operationId
    });

    return { operationId, destinationBatchId, total: into.after, before: out.before };
  })();
}

export type UpdateBatchDetailsInput = {
  batchId: number;
  purchaseDate: string | null;
  expirationDate: string | null;
  unitPrice: number | null;
  currency?: string | null;
  notes: string | null;
  userId: number | null;
};

function cleanDate(value: string | null, message: string) {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? new Date(`${trimmed}T00:00:00Z`) : null;
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
    throw new InventoryMutationError(message);
  }
  return trimmed;
}

// Edits purchase date, expiration date, price, and notes. Quantity and storage spot are not editable here:
// quantity changes through movements and the spot changes by moving stock. The edit is an audit event.
export function updateBatchDetails(database: Database.Database, input: UpdateBatchDetailsInput) {
  const purchaseDate = cleanDate(input.purchaseDate, "Enter a valid purchase date.");
  const expirationDate = cleanDate(input.expirationDate, "Enter a valid expiration date.");
  if (purchaseDate && expirationDate && expirationDate < purchaseDate) {
    throw new InventoryMutationError("The expiration date cannot be before the purchase date.");
  }
  if (input.unitPrice !== null && (!Number.isFinite(input.unitPrice) || input.unitPrice < 0)) {
    throw new InventoryMutationError("Price must be zero or more.");
  }
  const notes = input.notes?.trim() ? input.notes.trim() : null;
  if (notes !== null && notes.length > maxNotesLength) throw new InventoryMutationError("Notes must be 1000 characters or fewer.");

  return database.transaction(() => {
    const batch = loadBatch(database, input.batchId);
    requireChangeable(batch);

    const currency = input.unitPrice === null ? null : batch.currency ?? input.currency ?? null;
    const changes = diffChanges({
      purchaseDate: { from: batch.purchaseDate, to: purchaseDate },
      expirationDate: { from: batch.expirationDate, to: expirationDate },
      unitPrice: { from: batch.unitPrice, to: input.unitPrice },
      notes: { from: batch.notes, to: notes }
    });
    if (changes.length === 0) return { changed: false };

    database
      .prepare(
        `UPDATE inventory_batches
         SET purchase_date = ?, expiration_date = ?, unit_price = ?, currency = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
      .run(purchaseDate, expirationDate, input.unitPrice, currency, notes, batch.id);
    const details = { subject: variantDisplayName(batch), changes, currency: currency ?? batch.currency };
    recordInventoryEvent(database, {
      userId: input.userId,
      itemTypeId: batch.itemTypeId,
      productVariantId: batch.productVariantId,
      batchId: batch.id,
      eventType: "batch_updated",
      details
    });

    return { changed: true };
  })();
}

type ReversibleMovement = {
  id: number;
  batchId: number | null;
  movementType: string;
  quantityDelta: number;
  operationId: string | null;
};

const reversibleColumns = `id, batch_id as batchId, movement_type as movementType, quantity_delta as quantityDelta, operation_id as operationId`;

// Writes one compensating `reversal` movement per original row (newest first, so the second half of a
// transfer is undone before the first), all under a new operation id. Originals are never touched. Refused when:
// the movement is itself a reversal, it was already reversed, or undoing it would take a batch below zero
// (for example a purchase whose stock was already used).
function reverseRows(database: Database.Database, rows: ReversibleMovement[], input: { reason?: string | null; userId: number | null }) {
  const reason = cleanReason(input.reason, { required: false });
  const operationId = randomUUID();
  const reversalIds: number[] = [];
  let before = 0;
  let after = 0;

  for (const row of [...rows].sort((a, b) => b.id - a.id)) {
    if (row.movementType === "reversal") {
      throw new InventoryMutationError("An undone change cannot be undone again. Record the change again instead.");
    }
    const alreadyReversed = database.prepare("SELECT 1 FROM inventory_movements WHERE reverses_movement_id = ?").get(row.id);
    if (alreadyReversed) throw new InventoryMutationError("This change was already undone.");
    if (row.batchId === null) throw new InventoryMutationError("This change cannot be undone.");

    const result = applyMovement(database, {
      batchId: row.batchId,
      delta: -row.quantityDelta,
      movementType: "reversal",
      reason,
      userId: input.userId,
      operationId,
      reversesMovementId: row.id,
      shortageMessage: "Some of this stock was already used or moved, so this change cannot be undone."
    });
    if (reversalIds.length === 0) before = result.before;
    after = result.after;
    reversalIds.push(result.movementId);
  }

  return { operationId, reversalIds, before, after };
}

// Undoes one movement. A movement that belongs to a multi-row operation (a transfer, or a consumption that
// spanned batches) is refused here: undo the whole operation with `reverseOperation` so item totals stay right.
export function reverseMovement(database: Database.Database, input: { movementId: number; reason?: string | null; userId: number | null }) {
  return database.transaction(() => {
    const row = database.prepare(`SELECT ${reversibleColumns} FROM inventory_movements WHERE id = ?`).get(input.movementId) as
      | ReversibleMovement
      | undefined;
    if (!row) throw new InventoryMutationError("Change not found.");

    if (row.operationId) {
      const siblings = database.prepare("SELECT COUNT(*) as count FROM inventory_movements WHERE operation_id = ?").get(row.operationId) as {
        count: number;
      };
      if (siblings.count > 1) throw new InventoryMutationError("This change is part of a group, so it has to be undone together.");
    }

    return reverseRows(database, [row], input);
  })();
}

// Undoes every movement of an operation as one group; all of it succeeds or none of it does.
export function reverseOperation(database: Database.Database, input: { operationId: string; reason?: string | null; userId: number | null }) {
  return database.transaction(() => {
    const rows = database
      .prepare(`SELECT ${reversibleColumns} FROM inventory_movements WHERE operation_id = ? ORDER BY id ASC`)
      .all(input.operationId) as ReversibleMovement[];
    if (rows.length === 0) throw new InventoryMutationError("Change not found.");

    return reverseRows(database, rows, input);
  })();
}

// Batches of one item for the "What you have" list: nearest expiration first, empty batches last and only
// when `includeFinished` is set. Batches of archived brands and versions are flagged, never hidden by rule
// (they hold no stock, so they appear with the finished ones).
export function getItemBatches(database: Database.Database, itemTypeId: number, options: { includeFinished?: boolean } = {}) {
  const rows = database
    .prepare(
      `SELECT ib.id, ib.product_variant_id as productVariantId, pv.brand, pv.commercial_name as commercialName,
              pv.variant_name as variantName, pv.package_size as packageSize, pv.package_unit as packageUnit,
              pv.is_archived as variantArchived, ib.location_id as locationId, sl.name as locationName, ib.quantity,
              ib.purchase_date as purchaseDate, ib.expiration_date as expirationDate, ib.unit_price as unitPrice, ib.currency, ib.notes
       FROM inventory_batches ib
       JOIN product_variants pv ON pv.id = ib.product_variant_id
       LEFT JOIN storage_locations sl ON sl.id = ib.location_id
       WHERE pv.item_type_id = ? AND (? = 1 OR ib.quantity > 0)
       ORDER BY ib.quantity = 0 ASC, pv.is_archived ASC, ib.expiration_date IS NULL ASC, ib.expiration_date ASC, ib.id ASC`
    )
    .all(itemTypeId, options.includeFinished ? 1 : 0) as Array<Omit<ItemBatch, "variantArchived"> & { variantArchived: number }>;
  const finished = database
    .prepare(
      `SELECT COUNT(*) as count
       FROM inventory_batches ib
       JOIN product_variants pv ON pv.id = ib.product_variant_id
       WHERE pv.item_type_id = ? AND ib.quantity = 0`
    )
    .get(itemTypeId) as { count: number };

  return {
    batches: rows.map((row) => ({ ...row, variantArchived: row.variantArchived === 1 }) as ItemBatch),
    finishedCount: finished.count
  };
}
