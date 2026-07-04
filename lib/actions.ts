"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clearSession, createSession, hashPassword, requireUser, verifyPassword } from "./auth";
import { db, ensureWritableBatch, firstVariantForItem, getInventoryItem, getInventoryItems } from "./db";
import { saveUploadedImage } from "./uploads";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, key: string) {
  const value = text(formData, key);
  return value.length > 0 ? value : null;
}

function numberValue(formData: FormData, key: string, fallback = 0) {
  const value = Number(text(formData, key));
  return Number.isFinite(value) ? value : fallback;
}

function fileValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return value instanceof File ? value : null;
}

function revalidateInventorySurfaces() {
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/inventory/add");
  revalidatePath("/shopping-list");
  revalidatePath("/history");
}

export async function setupAction(formData: FormData) {
  const username = text(formData, "username");
  const displayName = text(formData, "displayName") || username;
  const password = text(formData, "password");

  if (username.length < 3 || password.length < 8) {
    redirect("/setup?error=Use%20at%20least%203%20characters%20for%20the%20username%20and%208%20for%20the%20password.");
  }

  const existing = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
  if (existing.count > 0) redirect("/login");

  const result = db
    .prepare("INSERT INTO users (username, display_name, password_hash) VALUES (?, ?, ?)")
    .run(username, displayName, hashPassword(password));

  await createSession(Number(result.lastInsertRowid));
  redirect("/dashboard");
}

export async function loginAction(formData: FormData) {
  const username = text(formData, "username");
  const password = text(formData, "password");
  const user = db
    .prepare("SELECT id, password_hash as passwordHash FROM users WHERE username = ?")
    .get(username) as { id: number; passwordHash: string } | undefined;

  if (!user || !verifyPassword(password, user.passwordHash)) {
    redirect("/login?error=Invalid%20username%20or%20password.");
  }

  await createSession(user.id);
  redirect("/dashboard");
}

export async function logoutAction() {
  await clearSession();
  redirect("/login");
}

export async function createItemAction(formData: FormData) {
  await requireUser();

  const name = text(formData, "name");
  const categoryId = numberValue(formData, "categoryId");
  const locationId = numberValue(formData, "locationId") || null;
  const unit = text(formData, "unit") || "unit";
  const targetQuantity = text(formData, "targetQuantity") ? numberValue(formData, "targetQuantity") : null;
  const minimumQuantity = text(formData, "minimumQuantity") ? numberValue(formData, "minimumQuantity") : null;
  const brand = optionalText(formData, "brand");
  const commercialName = optionalText(formData, "commercialName") ?? name;
  const quantity = Math.max(numberValue(formData, "quantity"), 0);
  const packageSize = optionalText(formData, "packageSize");
  const packageUnit = optionalText(formData, "packageUnit");
  const notes = optionalText(formData, "notes");
  const imagePath = await saveUploadedImage(fileValue(formData, "image"));

  if (!name || !categoryId) redirect("/inventory/add?mode=item&error=Add%20an%20item%20name%20and%20category.");

  db.transaction(() => {
    const itemResult = db
      .prepare(
        `INSERT INTO item_types
          (category_id, name, control_unit, target_quantity, minimum_quantity, default_location_id, image_path, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(categoryId, name, unit, targetQuantity, minimumQuantity, locationId, imagePath, notes);

    const itemTypeId = Number(itemResult.lastInsertRowid);
    const variantResult = db
      .prepare(
        `INSERT INTO product_variants
          (item_type_id, brand, commercial_name, package_size, package_unit, image_path, preferred)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
      .run(itemTypeId, brand, commercialName, packageSize, packageUnit, imagePath);

    const productVariantId = Number(variantResult.lastInsertRowid);
    const batchResult = db
      .prepare("INSERT INTO inventory_batches (product_variant_id, location_id, quantity) VALUES (?, ?, ?)")
      .run(productVariantId, locationId, quantity);

    if (quantity > 0) {
      db.prepare(
        `INSERT INTO inventory_movements
          (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason)
         VALUES (?, ?, 'initial_stock', ?, 0, ?, 'Starting amount')`
      ).run(productVariantId, Number(batchResult.lastInsertRowid), quantity, quantity);
    }
  })();

  revalidateInventorySurfaces();
  redirect("/inventory");
}

export async function adjustItemAction(formData: FormData) {
  await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  const delta = numberValue(formData, "delta");
  const reason = optionalText(formData, "reason") ?? (delta > 0 ? "Added by hand" : "Used at home");

  if (!itemTypeId || delta === 0) redirect("/inventory");

  const variant = firstVariantForItem(itemTypeId);
  if (!variant) redirect("/inventory?error=Add%20this%20item%20again%20before%20changing%20stock.");

  const item = getInventoryItem(itemTypeId);
  if (!item) redirect("/inventory");
  const before = item.currentQuantity;
  const after = before + delta;
  if (after < 0) redirect("/inventory?error=Stock%20cannot%20go%20below%20zero.");

  db.transaction(() => {
    if (delta > 0) {
      const batchId = ensureWritableBatch(variant.id);
      db.prepare("UPDATE inventory_batches SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(
        delta,
        batchId
      );
      db.prepare(
        `INSERT INTO inventory_movements
          (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason)
         VALUES (?, ?, 'quick_add', ?, ?, ?, ?)`
      ).run(variant.id, batchId, delta, before, after, reason);
      return;
    }

    let remaining = Math.abs(delta);
    const batches = db
      .prepare(
        `SELECT id, quantity FROM inventory_batches
         WHERE product_variant_id = ? AND quantity > 0
         ORDER BY expiration_date IS NULL, expiration_date ASC, id ASC`
      )
      .all(variant.id) as Array<{ id: number; quantity: number }>;

    for (const batch of batches) {
      if (remaining <= 0) break;
      const consumed = Math.min(batch.quantity, remaining);
      db.prepare("UPDATE inventory_batches SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(
        consumed,
        batch.id
      );
      remaining -= consumed;
    }

    db.prepare(
      `INSERT INTO inventory_movements
        (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason)
       VALUES (?, NULL, 'quick_consume', ?, ?, ?, ?)`
    ).run(variant.id, delta, before, after, reason);
  })();

  revalidatePath("/");
  revalidatePath("/inventory");
  revalidatePath("/shopping-list");
}

export async function addPurchaseAction(formData: FormData) {
  await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  const quantity = Math.max(numberValue(formData, "quantity"), 0);
  const purchaseDate = optionalText(formData, "purchaseDate");
  const expirationDate = optionalText(formData, "expirationDate");
  const unitPrice = text(formData, "unitPrice") ? numberValue(formData, "unitPrice") : null;
  const locationId = numberValue(formData, "locationId") || null;
  const note = optionalText(formData, "notes");

  if (!itemTypeId || quantity <= 0) {
    redirect("/inventory/add?mode=purchase&error=Choose%20an%20item%20and%20enter%20how%20many%20you%20bought.");
  }

  const variant = firstVariantForItem(itemTypeId);
  if (!variant) redirect("/inventory/add?mode=purchase&error=Add%20this%20item%20again%20before%20adding%20a%20purchase.");

  const before = getInventoryItem(itemTypeId)?.currentQuantity ?? 0;
  const after = before + quantity;

  db.transaction(() => {
    const batch = db
      .prepare(
        `INSERT INTO inventory_batches
          (product_variant_id, location_id, quantity, purchase_date, expiration_date, unit_price, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(variant.id, locationId, quantity, purchaseDate, expirationDate, unitPrice, note);

    db.prepare(
      `INSERT INTO inventory_movements
        (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason)
       VALUES (?, ?, 'purchase', ?, ?, ?, ?)`
    ).run(variant.id, Number(batch.lastInsertRowid), quantity, before, after, note ?? "Purchase");
  })();

  revalidateInventorySurfaces();
  redirect("/inventory");
}

export async function addManualShoppingItemAction(formData: FormData) {
  await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId") || null;
  const quantity = Math.max(numberValue(formData, "quantity", 1), 1);
  const notes = optionalText(formData, "notes");

  if (!itemTypeId && !notes) redirect("/shopping-list?error=Choose%20an%20item%20or%20write%20a%20note.");

  db.prepare(
    `INSERT INTO shopping_list_items (item_type_id, source, requested_quantity, notes)
     VALUES (?, 'manual', ?, ?)`
  ).run(itemTypeId, quantity, notes);

  revalidatePath("/shopping-list");
}

export async function confirmShoppingItemAction(formData: FormData) {
  await requireUser();
  const listId = numberValue(formData, "listId");
  const itemTypeId = numberValue(formData, "itemTypeId");
  const quantity = Math.max(numberValue(formData, "quantity"), 0);

  if (!itemTypeId || quantity <= 0) redirect("/shopping-list");

  const variant = firstVariantForItem(itemTypeId);
  if (!variant) redirect("/shopping-list?error=Add%20this%20item%20again%20before%20marking%20it%20purchased.");

  const before = getInventoryItem(itemTypeId)?.currentQuantity ?? 0;
  const after = before + quantity;

  db.transaction(() => {
    const batch = db
      .prepare(
        `INSERT INTO inventory_batches
          (product_variant_id, quantity, notes)
         VALUES (?, ?, 'Marked as bought')`
      )
      .run(variant.id, quantity);

    db.prepare(
      `INSERT INTO inventory_movements
        (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason)
       VALUES (?, ?, 'purchase', ?, ?, ?, 'Marked as bought')`
    ).run(variant.id, Number(batch.lastInsertRowid), quantity, before, after);

    if (listId > 0) {
      db.prepare("UPDATE shopping_list_items SET status = 'purchased', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(listId);
    }
  })();

  revalidatePath("/");
  revalidatePath("/shopping-list");
  revalidatePath("/inventory");
}

export async function hideShoppingSuggestionAction(formData: FormData) {
  await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/shopping-list");
  db.prepare(
    `INSERT INTO shopping_list_items (item_type_id, source, requested_quantity, status, notes)
     VALUES (?, 'auto', 0, 'hidden', 'Suggestion hidden')`
  ).run(itemTypeId);
  revalidatePath("/shopping-list");
}

export async function exportInventoryCsv() {
  await requireUser();
  const rows = getInventoryItems();
  const header = ["Item", "Category", "Current stock", "Keep on hand", "Restock at", "Unit", "Status"];
  const body = rows.map((row) => [
    row.name,
    row.categoryName,
    String(row.currentQuantity),
    String(row.targetQuantity ?? ""),
    String(row.minimumQuantity ?? ""),
    row.unit,
    row.status
  ]);

  return [header, ...body]
    .map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
    .join("\n");
}
