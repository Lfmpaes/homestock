import type Database from "better-sqlite3";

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
  imagePath?: string | null;
};

type ItemState = {
  id: number;
  categoryId: number;
  defaultLocationId: number | null;
  imagePath: string | null;
  isArchived: number;
};

function getItemState(database: Database.Database, itemTypeId: number) {
  return database
    .prepare(
      `SELECT
        id,
        category_id as categoryId,
        default_location_id as defaultLocationId,
        image_path as imagePath,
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

export function updateItemType(database: Database.Database, input: UpdateItemTypeInput) {
  if (!Number.isInteger(input.itemTypeId) || input.itemTypeId <= 0) throw new ItemMutationError("Item not found.");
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

  return database.transaction(() => {
    const current = getItemState(database, input.itemTypeId);
    if (!current) throw new ItemMutationError("Item not found.");
    if (current.isArchived) throw new ItemMutationError("Restore this item before editing it.");

    requireActiveCategory(database, input.categoryId);
    requireActiveLocation(database, input.defaultLocationId);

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
        input.notes,
        input.itemTypeId
      );

    return { previousImagePath: current.imagePath, imagePath };
  })();
}

export function archiveItemType(database: Database.Database, itemTypeId: number) {
  return database.transaction(() => {
    const current = getItemState(database, itemTypeId);
    if (!current) throw new ItemMutationError("Item not found.");

    database.prepare("UPDATE item_types SET is_archived = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(itemTypeId);
    return { changed: current.isArchived === 0 };
  })();
}

export function restoreItemType(database: Database.Database, itemTypeId: number) {
  return database.transaction(() => {
    const current = getItemState(database, itemTypeId);
    if (!current) throw new ItemMutationError("Item not found.");

    requireActiveCategory(database, current.categoryId);
    requireActiveLocation(database, current.defaultLocationId);
    database.prepare("UPDATE item_types SET is_archived = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(itemTypeId);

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
