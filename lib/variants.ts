import type Database from "better-sqlite3";
import { diffChanges, recordInventoryEvent } from "./events.ts";

// Product variants are the brands, flavors, and package sizes bought for one item type. The UI calls them
// "brands & sizes". Rules (see docs/agents/domain.md):
// - Exactly one active variant per item type is preferred (enforced here and by a partial unique index).
// - Archived variants keep their batches and movements readable but never count toward item stock.
// - A variant can only be archived while it holds no stock, and an item always keeps one active variant.

export class VariantMutationError extends Error {}

export type VariantFields = {
  brand: string | null;
  // Falls back to the item name when empty so every variant has a readable name.
  commercialName: string | null;
  // Flavor, scent, or version, for example "Whole" or "Lavender".
  variantName: string | null;
  packageSize: string | null;
  packageUnit: string | null;
  // Manual text only; scanning and lookup are post-v1.0.
  barcode: string | null;
  notes: string | null;
};

export type CreateVariantInput = VariantFields & {
  itemTypeId: number;
  // User responsible for the change, recorded in the audit trail; null for system writes.
  userId: number | null;
  imagePath?: string | null;
  // Make this the preferred variant. The first active variant of an item is always preferred.
  preferred?: boolean;
};

export type UpdateVariantInput = VariantFields & {
  itemTypeId: number;
  variantId: number;
  userId: number | null;
  // undefined keeps the current image, null removes it.
  imagePath?: string | null;
};

type VariantState = {
  id: number;
  itemTypeId: number;
  brand: string | null;
  commercialName: string;
  variantName: string | null;
  packageSize: string | null;
  packageUnit: string | null;
  barcode: string | null;
  notes: string | null;
  imagePath: string | null;
  preferred: number;
  isArchived: number;
};

const maxTextLength = 120;
const maxBarcodeLength = 64;
const maxNotesLength = 1000;

export function variantDisplayName(variant: { brand: string | null; commercialName: string; variantName: string | null }) {
  return [variant.brand, variant.commercialName, variant.variantName].filter(Boolean).join(" ");
}

export function variantPackageLabel(variant: { packageSize: string | null; packageUnit: string | null }) {
  return [variant.packageSize, variant.packageUnit].filter(Boolean).join(" ");
}

// Name plus package, for example "Piracanjuba Milk Whole · 1 l"; used wherever a brand or version is picked.
export function variantLabel(variant: {
  brand: string | null;
  commercialName: string;
  variantName: string | null;
  packageSize: string | null;
  packageUnit: string | null;
}) {
  return [variantDisplayName(variant), variantPackageLabel(variant)].filter(Boolean).join(" · ");
}

function requireEditableItem(database: Database.Database, itemTypeId: number) {
  if (!Number.isInteger(itemTypeId) || itemTypeId <= 0) throw new VariantMutationError("Item not found.");
  const item = database.prepare("SELECT name, is_archived as isArchived FROM item_types WHERE id = ?").get(itemTypeId) as
    | { name: string; isArchived: number }
    | undefined;
  if (!item) throw new VariantMutationError("Item not found.");
  if (item.isArchived) throw new VariantMutationError("Restore this item before changing its brands and sizes.");
  return item;
}

function getVariantState(database: Database.Database, itemTypeId: number, variantId: number) {
  const variant = database
    .prepare(
      `SELECT id, item_type_id as itemTypeId, brand, commercial_name as commercialName, variant_name as variantName,
              package_size as packageSize, package_unit as packageUnit, barcode, notes,
              image_path as imagePath, preferred, is_archived as isArchived
       FROM product_variants
       WHERE id = ? AND item_type_id = ?`
    )
    .get(variantId, itemTypeId) as VariantState | undefined;
  if (!variant) throw new VariantMutationError("Brand or version not found.");
  return variant;
}

function cleanFields(fields: VariantFields, itemName: string) {
  const clean = (value: string | null) => {
    const trimmed = value?.trim() ?? "";
    return trimmed.length > 0 ? trimmed : null;
  };
  const cleaned = {
    brand: clean(fields.brand),
    commercialName: clean(fields.commercialName),
    variantName: clean(fields.variantName),
    packageSize: clean(fields.packageSize),
    packageUnit: clean(fields.packageUnit),
    barcode: clean(fields.barcode),
    notes: clean(fields.notes)
  };

  if (!cleaned.brand && !cleaned.commercialName && !cleaned.variantName && !cleaned.packageSize) {
    throw new VariantMutationError("Add a brand, name, version, or size.");
  }
  const shortTexts = [cleaned.brand, cleaned.commercialName, cleaned.variantName, cleaned.packageSize, cleaned.packageUnit];
  if (shortTexts.some((value) => value !== null && value.length > maxTextLength)) {
    throw new VariantMutationError("Names and sizes must be 120 characters or fewer.");
  }
  if (cleaned.barcode !== null && cleaned.barcode.length > maxBarcodeLength) {
    throw new VariantMutationError("Barcode must be 64 characters or fewer.");
  }
  if (cleaned.notes !== null && cleaned.notes.length > maxNotesLength) {
    throw new VariantMutationError("Notes must be 1000 characters or fewer.");
  }

  return { ...cleaned, commercialName: cleaned.commercialName ?? itemName };
}

function storedNames(variant: VariantState) {
  return { brand: variant.brand, commercialName: variant.commercialName, variantName: variant.variantName };
}

function clearPreferred(database: Database.Database, itemTypeId: number) {
  database.prepare("UPDATE product_variants SET preferred = 0 WHERE item_type_id = ? AND preferred = 1").run(itemTypeId);
}

export function createVariant(database: Database.Database, input: CreateVariantInput) {
  return database.transaction(() => {
    const item = requireEditableItem(database, input.itemTypeId);
    const fields = cleanFields(input, item.name);
    const hasPreferred = database
      .prepare("SELECT 1 FROM product_variants WHERE item_type_id = ? AND preferred = 1 AND is_archived = 0")
      .get(input.itemTypeId);
    const preferred = input.preferred === true || !hasPreferred;
    // Clear first: the partial unique index allows only one preferred row per item at any moment.
    if (preferred) clearPreferred(database, input.itemTypeId);

    const result = database
      .prepare(
        `INSERT INTO product_variants
          (item_type_id, brand, commercial_name, variant_name, package_size, package_unit, barcode, image_path, preferred, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.itemTypeId,
        fields.brand,
        fields.commercialName,
        fields.variantName,
        fields.packageSize,
        fields.packageUnit,
        fields.barcode,
        input.imagePath ?? null,
        preferred ? 1 : 0,
        fields.notes
      );

    const id = Number(result.lastInsertRowid);
    recordInventoryEvent(database, {
      userId: input.userId,
      itemTypeId: input.itemTypeId,
      productVariantId: id,
      eventType: "variant_created",
      details: { subject: variantDisplayName(fields) }
    });

    return { id, preferred };
  })();
}

export function updateVariant(database: Database.Database, input: UpdateVariantInput) {
  return database.transaction(() => {
    const item = requireEditableItem(database, input.itemTypeId);
    const current = getVariantState(database, input.itemTypeId, input.variantId);
    if (current.isArchived) throw new VariantMutationError("Restore this brand or version before editing it.");

    const fields = cleanFields(input, item.name);
    const imagePath = input.imagePath === undefined ? current.imagePath : input.imagePath;
    database
      .prepare(
        `UPDATE product_variants
         SET brand = ?,
             commercial_name = ?,
             variant_name = ?,
             package_size = ?,
             package_unit = ?,
             barcode = ?,
             image_path = ?,
             notes = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
      .run(
        fields.brand,
        fields.commercialName,
        fields.variantName,
        fields.packageSize,
        fields.packageUnit,
        fields.barcode,
        imagePath,
        fields.notes,
        input.variantId
      );

    const changes = diffChanges({
      brand: { from: current.brand, to: fields.brand },
      name: { from: current.commercialName, to: fields.commercialName },
      version: { from: current.variantName, to: fields.variantName },
      packageSize: { from: current.packageSize, to: fields.packageSize },
      packageUnit: { from: current.packageUnit, to: fields.packageUnit },
      barcode: { from: current.barcode, to: fields.barcode },
      notes: { from: current.notes, to: fields.notes },
      image: { from: current.imagePath, to: imagePath }
    });
    if (changes.length > 0) {
      recordInventoryEvent(database, {
        userId: input.userId,
        itemTypeId: input.itemTypeId,
        productVariantId: input.variantId,
        eventType: "variant_updated",
        details: { subject: variantDisplayName(fields), changes }
      });
    }

    return { previousImagePath: current.imagePath, imagePath };
  })();
}

export function setPreferredVariant(database: Database.Database, itemTypeId: number, variantId: number, userId: number | null) {
  return database.transaction(() => {
    requireEditableItem(database, itemTypeId);
    const variant = getVariantState(database, itemTypeId, variantId);
    if (variant.isArchived) throw new VariantMutationError("Restore this brand or version before making it the usual choice.");

    if (!variant.preferred) {
      clearPreferred(database, itemTypeId);
      database.prepare("UPDATE product_variants SET preferred = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(variantId);
      recordInventoryEvent(database, {
        userId,
        itemTypeId,
        productVariantId: variantId,
        eventType: "variant_preferred",
        details: { subject: variantDisplayName(storedNames(variant)) }
      });
    }
    return { changed: !variant.preferred };
  })();
}

// Archiving is refused while the variant holds stock, so item totals never change by archiving. If the
// archived variant was preferred, the preference moves to the oldest remaining active variant.
export function archiveVariant(database: Database.Database, itemTypeId: number, variantId: number, userId: number | null) {
  return database.transaction(() => {
    requireEditableItem(database, itemTypeId);
    const variant = getVariantState(database, itemTypeId, variantId);
    if (variant.isArchived) return { changed: false, newPreferredId: null };

    const stock = database
      .prepare("SELECT COALESCE(SUM(quantity), 0) as quantity FROM inventory_batches WHERE product_variant_id = ?")
      .get(variantId) as { quantity: number };
    if (stock.quantity > 0) {
      throw new VariantMutationError("Use up the stock of this brand or version before archiving it.");
    }

    const successor = database
      .prepare("SELECT id FROM product_variants WHERE item_type_id = ? AND is_archived = 0 AND id <> ? ORDER BY id ASC LIMIT 1")
      .get(itemTypeId, variantId) as { id: number } | undefined;
    if (!successor) throw new VariantMutationError("Keep at least one active brand or version for this item.");

    database.prepare("UPDATE product_variants SET is_archived = 1, preferred = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(variantId);
    recordInventoryEvent(database, {
      userId,
      itemTypeId,
      productVariantId: variantId,
      eventType: "variant_archived",
      details: { subject: variantDisplayName(storedNames(variant)) }
    });
    let newPreferredId: number | null = null;
    if (variant.preferred) {
      database.prepare("UPDATE product_variants SET preferred = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(successor.id);
      newPreferredId = successor.id;
      recordInventoryEvent(database, {
        userId,
        itemTypeId,
        productVariantId: successor.id,
        eventType: "variant_preferred",
        details: { subject: variantDisplayName(storedNames(getVariantState(database, itemTypeId, successor.id))), automatic: true }
      });
    }
    return { changed: true, newPreferredId };
  })();
}

// A restored variant is never preferred, unless the item has no preferred variant at the moment.
export function restoreVariant(database: Database.Database, itemTypeId: number, variantId: number, userId: number | null) {
  return database.transaction(() => {
    requireEditableItem(database, itemTypeId);
    const variant = getVariantState(database, itemTypeId, variantId);
    if (!variant.isArchived) return { changed: false };

    const hasPreferred = database
      .prepare("SELECT 1 FROM product_variants WHERE item_type_id = ? AND preferred = 1 AND is_archived = 0")
      .get(itemTypeId);
    database
      .prepare("UPDATE product_variants SET is_archived = 0, preferred = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(hasPreferred ? 0 : 1, variantId);
    recordInventoryEvent(database, {
      userId,
      itemTypeId,
      productVariantId: variantId,
      eventType: "variant_restored",
      details: { subject: variantDisplayName(storedNames(variant)) }
    });
    return { changed: true };
  })();
}
