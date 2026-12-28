import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";

export class InventoryMutationError extends Error {}

// Quantities are REAL columns. Whole packages are exact, but fractional sums drift (0.1 + 0.2), so every
// quantity that is stored or compared is rounded to this many decimals first (see docs/agents/domain.md).
export const QUANTITY_DECIMALS = 3;

export function roundQuantity(value: number) {
  const factor = 10 ** QUANTITY_DECIMALS;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

type StockAdjustment = {
  itemTypeId: number;
  delta: number;
  reason: string;
  // User responsible for the change; null for system-driven writes such as sample data.
  userId: number | null;
};

type PurchaseStock = {
  itemTypeId: number;
  // Variant that receives the stock; defaults to the item's preferred active variant.
  productVariantId?: number | null;
  quantity: number;
  locationId?: number | null;
  purchaseDate?: string | null;
  expirationDate?: string | null;
  currency?: string | null;
  unitPrice?: number | null;
  notes?: string | null;
  movementType: "purchase" | "shopping_confirmed";
  reason: string;
  shoppingListItemId?: number | null;
  // Set by lib/shopping.ts after it checked that the suggestion (including a changed quantity) is still current.
  suggestionVerified?: boolean;
  userId: number | null;
};

type ItemStockRow = {
  defaultLocationId: number | null;
  targetQuantity: number | null;
  quantity: number;
};

type BatchAllocation = {
  batchId: number;
  productVariantId: number;
  quantity: number;
};

function itemStock(database: Database.Database, itemTypeId: number) {
  return database
    .prepare(
      `SELECT
        it.default_location_id as defaultLocationId,
        it.target_quantity as targetQuantity,
        COALESCE(SUM(CASE WHEN pv.is_archived = 0 THEN ib.quantity ELSE 0 END), 0) as quantity
       FROM item_types it
       LEFT JOIN product_variants pv ON pv.item_type_id = it.id
       LEFT JOIN inventory_batches ib ON ib.product_variant_id = pv.id
       WHERE it.id = ? AND it.is_archived = 0
       GROUP BY it.id`
    )
    .get(itemTypeId) as ItemStockRow | undefined;
}

function preferredVariantId(database: Database.Database, itemTypeId: number) {
  const row = database
    .prepare(
      `SELECT id
       FROM product_variants
       WHERE item_type_id = ? AND is_archived = 0
       ORDER BY preferred DESC, id ASC
       LIMIT 1`
    )
    .get(itemTypeId) as { id: number } | undefined;

  return row?.id ?? null;
}

function activeVariantId(database: Database.Database, itemTypeId: number, productVariantId: number) {
  const row = database
    .prepare("SELECT id FROM product_variants WHERE id = ? AND item_type_id = ? AND is_archived = 0")
    .get(productVariantId, itemTypeId) as { id: number } | undefined;
  if (!row) throw new InventoryMutationError("Choose an active brand or version for this item.");

  return row.id;
}

export function adjustItemStock(database: Database.Database, adjustment: StockAdjustment) {
  if (!Number.isFinite(adjustment.delta) || adjustment.delta === 0) {
    throw new InventoryMutationError("Stock adjustment must be a non-zero number.");
  }

  return database.transaction(() => {
    const item = itemStock(database, adjustment.itemTypeId);
    if (!item) throw new InventoryMutationError("Item not found.");

    const before = roundQuantity(item.quantity);

    if (adjustment.delta > 0) {
      const productVariantId = preferredVariantId(database, adjustment.itemTypeId);
      if (!productVariantId) throw new InventoryMutationError("Item has no active brand or version.");

      const batch = database
        .prepare("INSERT INTO inventory_batches (product_variant_id, location_id, quantity, notes) VALUES (?, ?, ?, ?)")
        .run(productVariantId, item.defaultLocationId, adjustment.delta, adjustment.reason);
      const batchId = Number(batch.lastInsertRowid);
      const after = roundQuantity(before + adjustment.delta);

      database
        .prepare(
          `INSERT INTO inventory_movements
            (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason, user_id)
           VALUES (?, ?, 'quick_add', ?, ?, ?, ?, ?)`
        )
        .run(productVariantId, batchId, adjustment.delta, before, after, adjustment.reason, adjustment.userId);

      return { before, after, appliedDelta: adjustment.delta, allocations: [{ batchId, productVariantId, quantity: adjustment.delta }] };
    }

    const requested = Math.abs(adjustment.delta);
    if (requested > before) throw new InventoryMutationError("Stock cannot go below zero.");

    const batches = database
      .prepare(
        `SELECT ib.id as batchId, pv.id as productVariantId, ib.quantity
         FROM inventory_batches ib
         JOIN product_variants pv ON pv.id = ib.product_variant_id
         JOIN item_types it ON it.id = pv.item_type_id
         WHERE it.id = ? AND it.is_archived = 0 AND pv.is_archived = 0 AND ib.quantity > 0
         ORDER BY ib.expiration_date IS NULL, ib.expiration_date ASC, ib.id ASC`
      )
      .all(adjustment.itemTypeId) as BatchAllocation[];

    // One operation id ties together the rows of a consumption that spans batches, so they can be undone as one.
    const operationId = randomUUID();
    let remaining = requested;
    let runningQuantity = before;
    const allocations: BatchAllocation[] = [];

    for (const batch of batches) {
      if (remaining <= 0) break;
      const consumed = Math.min(batch.quantity, remaining);
      const after = roundQuantity(runningQuantity - consumed);

      database
        .prepare("UPDATE inventory_batches SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(roundQuantity(batch.quantity - consumed), batch.batchId);
      database
        .prepare(
          `INSERT INTO inventory_movements
            (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason, user_id, operation_id)
           VALUES (?, ?, 'quick_consume', ?, ?, ?, ?, ?, ?)`
        )
        .run(batch.productVariantId, batch.batchId, -consumed, runningQuantity, after, adjustment.reason, adjustment.userId, operationId);

      allocations.push({ ...batch, quantity: consumed });
      remaining = roundQuantity(remaining - consumed);
      runningQuantity = after;
    }

    if (remaining > 0) throw new InventoryMutationError("Available batch stock is inconsistent with the item total.");

    return { before, after: runningQuantity, appliedDelta: -requested, allocations };
  })();
}

export function addItemStock(database: Database.Database, purchase: PurchaseStock) {
  if (!Number.isFinite(purchase.quantity) || purchase.quantity <= 0) {
    throw new InventoryMutationError("Purchase quantity must be greater than zero.");
  }

  return database.transaction(() => {
    const item = itemStock(database, purchase.itemTypeId);
    if (!item) throw new InventoryMutationError("Item not found.");
    const productVariantId = purchase.productVariantId
      ? activeVariantId(database, purchase.itemTypeId, purchase.productVariantId)
      : preferredVariantId(database, purchase.itemTypeId);
    if (!productVariantId) throw new InventoryMutationError("Item has no active brand or version.");

    if (purchase.shoppingListItemId && purchase.shoppingListItemId > 0) {
      const openListItem = database
        .prepare("SELECT id FROM shopping_list_items WHERE id = ? AND item_type_id = ? AND status = 'open'")
        .get(purchase.shoppingListItemId, purchase.itemTypeId);
      if (!openListItem) throw new InventoryMutationError("Shopping list item is no longer open.");
    }

    if (purchase.shoppingListItemId && purchase.shoppingListItemId < 0) {
      const liveGap = Math.max((item.targetQuantity ?? 0) - item.quantity, 0);
      if (-purchase.shoppingListItemId !== purchase.itemTypeId || liveGap <= 0 || (!purchase.suggestionVerified && purchase.quantity !== liveGap)) {
        throw new InventoryMutationError("Shopping suggestion is no longer current.");
      }
    }

    const locationId = purchase.locationId ?? item.defaultLocationId;
    const batch = database
      .prepare(
        `INSERT INTO inventory_batches
          (product_variant_id, location_id, quantity, purchase_date, expiration_date, unit_price, currency, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        productVariantId,
        locationId,
        purchase.quantity,
        purchase.purchaseDate ?? null,
        purchase.expirationDate ?? null,
        purchase.unitPrice ?? null,
        purchase.unitPrice == null ? null : purchase.currency ?? null,
        purchase.notes ?? null
      );
    const batchId = Number(batch.lastInsertRowid);
    const after = roundQuantity(item.quantity + purchase.quantity);

    database
      .prepare(
        `INSERT INTO inventory_movements
          (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason, user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(productVariantId, batchId, purchase.movementType, purchase.quantity, roundQuantity(item.quantity), after, purchase.reason, purchase.userId);

    if (purchase.shoppingListItemId && purchase.shoppingListItemId > 0) {
      database
        .prepare(
          `UPDATE shopping_list_items
           SET status = 'purchased', updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND item_type_id = ? AND status = 'open'`
        )
        .run(purchase.shoppingListItemId, purchase.itemTypeId);
    }

    return { before: roundQuantity(item.quantity), after, batchId, productVariantId, locationId };
  })();
}

export function getOpenShoppingListRows(database: Database.Database) {
  return database
    .prepare(
      `SELECT
        sli.id,
        sli.item_type_id as itemTypeId,
        COALESCE(it.name, 'Manual item') as itemName,
        c.name as categoryName,
        sli.source,
        sli.requested_quantity as requestedQuantity,
        COALESCE(
          (SELECT SUM(ib.quantity)
           FROM product_variants active_pv
           JOIN inventory_batches ib ON ib.product_variant_id = active_pv.id
           WHERE active_pv.item_type_id = it.id AND active_pv.is_archived = 0),
          0
        ) as currentQuantity,
        it.target_quantity as targetQuantity,
        sli.status,
        sli.notes
      FROM shopping_list_items sli
      LEFT JOIN item_types it ON it.id = sli.item_type_id
      LEFT JOIN categories c ON c.id = it.category_id
      WHERE sli.status = 'open' AND (sli.item_type_id IS NULL OR it.is_archived = 0)
      ORDER BY sli.created_at DESC`
    )
    .all();
}
