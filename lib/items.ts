import type Database from "better-sqlite3";
import { diffChanges, recordInventoryEvent } from "./events.ts";
import { calendarDay } from "./expiration.ts";
import { isTrackingUnit } from "./units.ts";
import { roundQuantity } from "./inventory.ts";

export class ItemMutationError extends Error {}

export type UpdateItemTypeInput = {
  itemTypeId: number;
  name: string;
  categoryId: number;
  unit: string;
  targetQuantity: number | null;
  minimumQuantity: number | null;
  defaultLocationId: number | null;
  notes: string | null;
  notificationsEnabled?: boolean;
  imagePath?: string | null;
  // User responsible for the change, recorded in the audit trail; null for system writes.
  userId: number | null;
};

type CreateItemInput = Omit<UpdateItemTypeInput, "itemTypeId" | "notificationsEnabled" | "imagePath"> & {
  imagePath: string | null;
  brand: string | null;
  commercialName: string;
  packageSize: string | null;
  packageUnit: string | null;
  quantity: number;
  purchaseDate?: string | null;
  expirationDate?: string | null;
  unitPrice?: number | null;
  currency?: string | null;
};

function validateItemFields(input: Pick<UpdateItemTypeInput, "name" | "categoryId" | "targetQuantity" | "minimumQuantity">) {
  if (!input.name.trim()) throw new ItemMutationError("Add an item name.");
  if (!Number.isInteger(input.categoryId) || input.categoryId <= 0) {
    throw new ItemMutationError("Choose a household group.");
  }
  if (input.targetQuantity !== null && (!Number.isFinite(input.targetQuantity) || input.targetQuantity < 0)) {
    throw new ItemMutationError("Keep on hand must be zero or more.");
  }
  if (input.minimumQuantity !== null && (!Number.isFinite(input.minimumQuantity) || input.minimumQuantity < 0)) {
    throw new ItemMutationError("Restock at must be zero or more.");
  }
  if (
    input.targetQuantity !== null &&
    input.minimumQuantity !== null &&
    input.minimumQuantity > input.targetQuantity
  ) {
    throw new ItemMutationError("Restock at cannot be greater than keep on hand.");
  }
}

export function validatePurchaseDetails({ purchaseDate, expirationDate, unitPrice }: Pick<CreateItemInput, "purchaseDate" | "expirationDate" | "unitPrice">) {
  for (const date of [purchaseDate, expirationDate]) {
    if (date != null && calendarDay(date) === null) throw new ItemMutationError("Use a valid date.");
  }
  if (purchaseDate && expirationDate && expirationDate < purchaseDate) {
    throw new ItemMutationError("The expiration date cannot be before the purchase date.");
  }
  if (unitPrice != null && (!Number.isFinite(unitPrice) || unitPrice < 0)) {
    throw new ItemMutationError("Price must be zero or more.");
  }
}

export function createItem(database: Database.Database, input: CreateItemInput) {
  validateItemFields(input);
  if (!isTrackingUnit(input.unit)) throw new ItemMutationError("Choose a valid unit.");
  validatePurchaseDetails(input);
  const { name, categoryId, unit, targetQuantity, minimumQuantity, defaultLocationId: locationId,
    imagePath, notes, brand, commercialName, packageSize, packageUnit, quantity, userId } = input;
  if (!Number.isFinite(quantity) || quantity < 0 || roundQuantity(quantity) !== quantity) {
    throw new ItemMutationError("Invalid quantity.");
  }
  const roundedQuantity = roundQuantity(quantity);
  return database.transaction(() => {
    requireActiveCategory(database, categoryId);
    requireActiveLocation(database, locationId);
    const itemResult = database
      .prepare(
        `INSERT INTO item_types
          (category_id, name, control_unit, target_quantity, minimum_quantity, default_location_id, image_path, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(categoryId, name.trim(), unit, targetQuantity, minimumQuantity, locationId, imagePath, notes);

    const itemTypeId = Number(itemResult.lastInsertRowid);
    const variantResult = database
      .prepare(
        `INSERT INTO product_variants
          (item_type_id, brand, commercial_name, package_size, package_unit, image_path, preferred)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
      .run(itemTypeId, brand, commercialName, packageSize, packageUnit, imagePath);

    const productVariantId = Number(variantResult.lastInsertRowid);
    if (roundedQuantity === 0) return itemTypeId;
    const batchResult = database
      .prepare(`INSERT INTO inventory_batches
        (product_variant_id, location_id, quantity, purchase_date, expiration_date, unit_price, currency)
        VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(productVariantId, locationId, roundedQuantity, input.purchaseDate ?? null, input.expirationDate ?? null,
        input.unitPrice ?? null, input.unitPrice == null ? null : input.currency ?? null);

    database.prepare(
      `INSERT INTO inventory_movements
        (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason, user_id)
       VALUES (?, ?, 'initial_stock', ?, 0, ?, 'Starting amount', ?)`
    ).run(productVariantId, Number(batchResult.lastInsertRowid), roundedQuantity, roundedQuantity, userId);
    return itemTypeId;
  })();
}

type ItemState = {
  id: number;
  name: string;
  categoryId: number;
  unit: string;
  targetQuantity: number | null;
  minimumQuantity: number | null;
  notes: string | null;
  defaultLocationId: number | null;
  imagePath: string | null;
  notificationsEnabled: number;
  isArchived: number;
};

function getItemState(database: Database.Database, itemTypeId: number) {
  return database
    .prepare(
      `SELECT
        id,
        name,
        category_id as categoryId,
        control_unit as unit,
        target_quantity as targetQuantity,
        minimum_quantity as minimumQuantity,
        notes,
        default_location_id as defaultLocationId,
        image_path as imagePath,
        notifications_enabled as notificationsEnabled,
        is_archived as isArchived
       FROM item_types
       WHERE id = ?`
    )
    .get(itemTypeId) as ItemState | undefined;
}

function requireActiveCategory(database: Database.Database, categoryId: number) {
  const category = database
    .prepare(
      `SELECT c.id
       FROM categories c
       LEFT JOIN categories parent ON parent.id = c.parent_category_id
       WHERE c.id = ?
         AND c.is_archived = 0
         AND (c.parent_category_id IS NULL OR parent.is_archived = 0)`
    )
    .get(categoryId);

  if (!category) throw new ItemMutationError("Choose an active household group.");
}

function requireActiveLocation(database: Database.Database, locationId: number | null) {
  if (!locationId) return;
  const location = database.prepare("SELECT id FROM storage_locations WHERE id = ? AND is_archived = 0").get(locationId);
  if (!location) throw new ItemMutationError("Choose an active storage spot.");
}

function categoryName(database: Database.Database, categoryId: number) {
  return (database.prepare("SELECT name FROM categories WHERE id = ?").get(categoryId) as { name: string } | undefined)?.name ?? null;
}

function locationName(database: Database.Database, locationId: number | null) {
  if (!locationId) return null;
  return (database.prepare("SELECT name FROM storage_locations WHERE id = ?").get(locationId) as { name: string } | undefined)?.name ?? null;
}

export function updateItemType(database: Database.Database, input: UpdateItemTypeInput) {
  if (!Number.isInteger(input.itemTypeId) || input.itemTypeId <= 0) throw new ItemMutationError("Item not found.");
  validateItemFields(input);

  return database.transaction(() => {
    const current = getItemState(database, input.itemTypeId);
    if (!current) throw new ItemMutationError("Item not found.");
    if (current.isArchived) throw new ItemMutationError("Restore this item before editing it.");

    requireActiveCategory(database, input.categoryId);
    requireActiveLocation(database, input.defaultLocationId);

    const notificationsEnabled = Number(input.notificationsEnabled ?? current.notificationsEnabled);
    const imagePath = input.imagePath === undefined ? current.imagePath : input.imagePath;
    database
      .prepare(
        `UPDATE item_types
         SET category_id = ?,
             name = ?,
             control_unit = ?,
             target_quantity = ?,
             minimum_quantity = ?,
             default_location_id = ?,
             image_path = ?,
             notifications_enabled = ?,
             notes = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
      .run(
        input.categoryId,
        input.name.trim(),
        input.unit,
        input.targetQuantity,
        input.minimumQuantity,
        input.defaultLocationId,
        imagePath,
        notificationsEnabled,
        input.notes,
        input.itemTypeId
      );

    // Targets, minimums, and product details are audit events (the item's own history, not stock movements).
    const newName = input.name.trim();
    const changes = diffChanges({
      name: { from: current.name, to: newName },
      category: { from: categoryName(database, current.categoryId), to: categoryName(database, input.categoryId) },
      unit: { from: current.unit, to: input.unit },
      target: { from: current.targetQuantity, to: input.targetQuantity },
      minimum: { from: current.minimumQuantity, to: input.minimumQuantity },
      usualSpot: { from: locationName(database, current.defaultLocationId), to: locationName(database, input.defaultLocationId) },
      notes: { from: current.notes, to: input.notes },
      notificationsEnabled: { from: current.notificationsEnabled, to: notificationsEnabled },
      image: { from: current.imagePath, to: imagePath }
    });
    if (changes.length > 0) {
      recordInventoryEvent(database, {
        userId: input.userId,
        itemTypeId: input.itemTypeId,
        eventType: "item_updated",
        details: { subject: newName, changes }
      });
    }

    return { previousImagePath: current.imagePath, imagePath };
  })();
}

export function archiveItemType(database: Database.Database, itemTypeId: number, userId: number | null) {
  return database.transaction(() => {
    const current = getItemState(database, itemTypeId);
    if (!current) throw new ItemMutationError("Item not found.");

    database.prepare("UPDATE item_types SET is_archived = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(itemTypeId);
    if (current.isArchived === 0) {
      recordInventoryEvent(database, { userId, itemTypeId, eventType: "item_archived", details: { subject: current.name } });
    }
    return { changed: current.isArchived === 0 };
  })();
}

export function restoreItemType(database: Database.Database, itemTypeId: number, userId: number | null) {
  return database.transaction(() => {
    const current = getItemState(database, itemTypeId);
    if (!current) throw new ItemMutationError("Item not found.");

    requireActiveCategory(database, current.categoryId);
    requireActiveLocation(database, current.defaultLocationId);
    database.prepare("UPDATE item_types SET is_archived = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(itemTypeId);
    if (current.isArchived === 1) {
      recordInventoryEvent(database, { userId, itemTypeId, eventType: "item_restored", details: { subject: current.name } });
    }

    return { changed: current.isArchived === 1 };
  })();
}

export function countImageReferences(database: Database.Database, imagePath: string) {
  const row = database
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM item_types WHERE image_path = ?) +
        (SELECT COUNT(*) FROM product_variants WHERE image_path = ?) as count`
    )
    .get(imagePath, imagePath) as { count: number };

  return row.count;
}
