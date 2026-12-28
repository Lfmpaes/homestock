"use server";

import { historyQuery, historyUndoCode, parseHistoryView } from "@/lib/history";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  AccountError,
  authenticate,
  changePassword,
  confirmPassword,
  createFirstUser,
  deleteAccount,
  revokeOtherSessions,
  revokeSession
} from "./account";
import { clearSession, createSession, getCurrentUser, getClientKey, getSessionToken, requireUser } from "./auth";
import { maxBackupBytes, NewerBackupError, restoreBackup } from "./backup";
import { importItemsCsv, maxCsvBytes, type ImportResult } from "./csv-import";
import { toCsv } from "./csv";
import { db, getInventoryItems, type CategoryKey } from "./db";
import { seedDefaults } from "./db-startup";
import { isLocale, localeCookieName } from "./i18n";
import {
  disposeBatchStock,
  finishBatch,
  reverseMovement,
  reverseOperation,
  setBatchQuantity,
  transferBatchStock,
  updateBatchDetails
} from "./batches";
import { inventoryQuery, parseInventoryView } from "./inventory-query";
import { addItemStock, adjustItemStock, InventoryMutationError } from "./inventory";
import {
  archiveItemType,
  countImageReferences,
  ItemMutationError,
  restoreItemType,
  updateItemType
} from "./items";
import { getPreferences, PreferenceError, resolveCurrency, updatePreferences } from "./preferences";
import { getLocale, getTranslator } from "./locale";
import {
  addManualItem,
  completeFreeFormItem,
  confirmShoppingItem,
  hideSuggestion,
  parseShoppingView,
  pruneSuggestionState,
  removeManualItem,
  restoreSuggestion,
  setSuggestionQuantity,
  ShoppingMutationError,
  shoppingViewQuery,
  unmarkPurchasedItem,
  updateManualItem
} from "./shopping";
import { isTrackingUnit } from "./units";
import { removeAllUploadedImages, removeUploadedImage, saveUploadedImage } from "./uploads";
import {
  archiveVariant,
  createVariant,
  restoreVariant,
  setPreferredVariant,
  updateVariant,
  VariantMutationError,
  type VariantFields
} from "./variants";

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

function optionalNumberValue(formData: FormData, key: string) {
  const rawValue = text(formData, key);
  if (!rawValue) return null;
  const value = Number(rawValue);
  return Number.isFinite(value) ? value : Number.NaN;
}

function fileValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return value instanceof File ? value : null;
}

function revalidateInventorySurfaces(itemTypeId?: number) {
  // Stock changes can end a shopping need; drop hidden/quantity state that belonged to it (WP5).
  pruneSuggestionState(db);
  revalidatePath("/notifications");
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/inventory/add");
  revalidatePath("/shopping-list");
  revalidatePath("/shopping-list/print");
  revalidatePath("/history");
  if (itemTypeId) revalidatePath(`/inventory/${itemTypeId}`);
}

function itemDetailPath(itemTypeId: number, parameter?: { name: string; value: string }) {
  const basePath = `/inventory/${itemTypeId}`;
  return parameter ? `${basePath}?${parameter.name}=${encodeURIComponent(parameter.value)}` : basePath;
}

function itemActionError(itemTypeId: number, message: string): never {
  redirect(itemDetailPath(itemTypeId, { name: "error", value: message }));
}

// Brand and version actions return to the item page, where the "Brands & sizes" panel shows their own notice or error.
function variantDetailPath(itemTypeId: number, parameter: { name: "variantError" | "variantNotice"; value: string }) {
  return `/inventory/${itemTypeId}?${parameter.name}=${encodeURIComponent(parameter.value)}`;
}

function variantActionError(itemTypeId: number, message: string): never {
  redirect(variantDetailPath(itemTypeId, { name: "variantError", value: message }));
}

// Reads variant fields from a form. The inline purchase form prefixes them (for example `newBrand`).
function variantFieldsFrom(formData: FormData, prefix = ""): VariantFields {
  const key = (name: string) => (prefix ? `${prefix}${name[0].toUpperCase()}${name.slice(1)}` : name);
  return {
    brand: optionalText(formData, key("brand")),
    commercialName: optionalText(formData, key("commercialName")),
    variantName: optionalText(formData, key("variantName")),
    packageSize: optionalText(formData, key("packageSize")),
    packageUnit: optionalText(formData, key("packageUnit")),
    barcode: optionalText(formData, key("barcode")),
    notes: optionalText(formData, key("notes"))
  };
}

// Stock actions on the item page ("What you have") return there with their own notice or error.
function batchDetailPath(formData: FormData, parameter: { name: "batchError" | "batchNotice"; value: string }) {
  const itemTypeId = numberValue(formData, "itemTypeId");
  const finished = text(formData, "showFinished") === "1" ? "&finished=1" : "";
  return `/inventory/${itemTypeId}?${parameter.name}=${encodeURIComponent(parameter.value)}${finished}`;
}

function batchActionError(formData: FormData, error: unknown): never {
  if (error instanceof InventoryMutationError) redirect(batchDetailPath(formData, { name: "batchError", value: error.message }));
  throw error;
}

async function removeImageIfUnreferenced(imagePath: string | null) {
  if (imagePath && countImageReferences(db, imagePath) === 0) {
    await removeUploadedImage(imagePath).catch(() => undefined);
  }
}

function revalidateManagementSurfaces() {
  revalidatePath("/settings");
  revalidatePath("/settings/categories");
  revalidatePath("/settings/locations");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/inventory/add");
  revalidatePath("/shopping-list");
}

function settingsReturnPath(formData: FormData) {
  const value = text(formData, "returnTo");
  return value === "/settings/categories" || value === "/settings/locations" ? value : "/settings";
}

function settingsActionError(formData: FormData, message: string) {
  redirect(`${settingsReturnPath(formData)}?error=${encodeURIComponent(message)}`);
}

function redirectToSettingsReturn(formData: FormData) {
  redirect(settingsReturnPath(formData));
}

function categoryKeyValue(formData: FormData) {
  const value = text(formData, "categoryKey");
  return value === "food" || value === "cleaning" || value === "custom" ? (value as CategoryKey) : "custom";
}

function optionalCategoryKeyValue(formData: FormData) {
  if (!formData.has("categoryKey")) return null;
  return categoryKeyValue(formData);
}

export async function setupAction(formData: FormData) {
  const username = text(formData, "username");
  const displayName = text(formData, "displayName");
  const password = String(formData.get("password") ?? "");

  let userId: number;
  try {
    userId = createFirstUser(db, { username, displayName, password });
  } catch (error) {
    if (error instanceof AccountError) {
      if (error.code === "accountExists") redirect("/login");
      redirect(`/setup?error=${error.code}`);
    }
    throw error;
  }

  await createSession(userId);
  redirect("/dashboard");
}

export async function loginAction(formData: FormData) {
  const username = text(formData, "username");
  const password = String(formData.get("password") ?? "");

  let userId: number;
  try {
    userId = authenticate(db, { username, password, clientKey: await getClientKey() }).id;
  } catch (error) {
    if (error instanceof AccountError) redirect(`/login?error=${error.code}`);
    throw error;
  }

  await createSession(userId);
  redirect("/dashboard");
}

export async function logoutAction() {
  await clearSession();
  redirect("/login");
}

export async function setLocaleAction(formData: FormData) {
  await requireUser();
  const locale = text(formData, "locale");
  if (isLocale(locale)) {
    const cookieStore = await cookies();
    cookieStore.set(localeCookieName, locale, {
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365
    });
  }

  revalidatePath("/", "layout");
  redirect("/settings");
}

export async function createItemAction(formData: FormData) {
  const user = await requireUser();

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

  if (!name || !categoryId) redirect("/inventory/add?mode=item&error=Add%20an%20item%20name%20and%20category.");

  let imagePath: string | null;
  try {
    imagePath = await saveUploadedImage(fileValue(formData, "image"));
  } catch (error) {
    const message = error instanceof Error ? error.message : "The image could not be saved.";
    redirect(`/inventory/add?mode=item&error=${encodeURIComponent(message)}`);
  }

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
          (product_variant_id, batch_id, movement_type, quantity_delta, quantity_before, quantity_after, reason, user_id)
         VALUES (?, ?, 'initial_stock', ?, 0, ?, 'Starting amount', ?)`
      ).run(productVariantId, Number(batchResult.lastInsertRowid), quantity, quantity, user.id);
    }
  })();

  revalidateInventorySurfaces();
  redirect("/inventory");
}

export async function updateItemAction(formData: FormData) {
  const user = await requireUser();

  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/inventory");

  const name = text(formData, "name");
  const categoryId = numberValue(formData, "categoryId");
  const unit = text(formData, "unit");
  const targetQuantity = optionalNumberValue(formData, "targetQuantity");
  const minimumQuantity = optionalNumberValue(formData, "minimumQuantity");
  const defaultLocationId = numberValue(formData, "locationId") || null;
  const notes = optionalText(formData, "notes");
  const removeImage = text(formData, "removeImage") === "yes";

  if (!name) itemActionError(itemTypeId, "Add an item name.");
  if (!categoryId) itemActionError(itemTypeId, "Choose a household group.");
  if (!isTrackingUnit(unit)) itemActionError(itemTypeId, "Choose a valid unit.");
  if (Number.isNaN(targetQuantity) || (targetQuantity !== null && targetQuantity < 0)) {
    itemActionError(itemTypeId, "Keep on hand must be zero or more.");
  }
  if (Number.isNaN(minimumQuantity) || (minimumQuantity !== null && minimumQuantity < 0)) {
    itemActionError(itemTypeId, "Restock at must be zero or more.");
  }

  let uploadedImagePath: string | null = null;
  try {
    uploadedImagePath = await saveUploadedImage(fileValue(formData, "image"));
  } catch (error) {
    const message = error instanceof Error ? error.message : "The image could not be saved.";
    itemActionError(itemTypeId, message);
  }

  const imagePath = uploadedImagePath ?? (removeImage ? null : undefined);
  let result: ReturnType<typeof updateItemType>;

  try {
    result = updateItemType(db, {
      notificationsEnabled: text(formData, "notificationsEnabled") === "yes",
      itemTypeId,
      name,
      categoryId,
      unit,
      targetQuantity,
      minimumQuantity,
      defaultLocationId,
      notes,
      imagePath,
      userId: user.id
    });
  } catch (error) {
    if (uploadedImagePath) await removeUploadedImage(uploadedImagePath).catch(() => undefined);
    if (error instanceof ItemMutationError) itemActionError(itemTypeId, error.message);
    throw error;
  }

  if (
    result.previousImagePath &&
    result.previousImagePath !== result.imagePath &&
    countImageReferences(db, result.previousImagePath) === 0
  ) {
    await removeUploadedImage(result.previousImagePath).catch(() => undefined);
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(itemDetailPath(itemTypeId, { name: "updated", value: "1" }));
}

export async function archiveItemAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/inventory");

  try {
    archiveItemType(db, itemTypeId, user.id);
  } catch (error) {
    if (error instanceof ItemMutationError) itemActionError(itemTypeId, error.message);
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect("/inventory?archived=1");
}

export async function restoreItemAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/inventory?archived=1");

  try {
    restoreItemType(db, itemTypeId, user.id);
  } catch (error) {
    if (error instanceof ItemMutationError) itemActionError(itemTypeId, error.message);
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(itemDetailPath(itemTypeId, { name: "restored", value: "1" }));
}

export async function adjustItemAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  const delta = numberValue(formData, "delta");
  const reason = optionalText(formData, "reason") ?? (delta > 0 ? "Added by hand" : "Used at home");

  const view = parseInventoryView(Object.fromEntries(new URLSearchParams(optionalText(formData, "view") ?? "")));
  const params = new URLSearchParams(inventoryQuery(view));
  if (!itemTypeId) redirect(params.size ? `/inventory?${params}` : "/inventory");

  try {
    adjustItemStock(db, { itemTypeId, delta, reason, userId: user.id });
  } catch (error) {
    if (error instanceof InventoryMutationError) {
      params.set("error", error.message);
      redirect(`/inventory?${params}`);
    }
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
}

export async function addPurchaseAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  const quantity = Math.max(numberValue(formData, "quantity"), 0);
  const purchaseDate = optionalText(formData, "purchaseDate");
  const expirationDate = optionalText(formData, "expirationDate");
  const currency = resolveCurrency(getPreferences(db).currency, await getLocale());
  const unitPrice = text(formData, "unitPrice") ? numberValue(formData, "unitPrice") : null;
  const locationId = numberValue(formData, "locationId") || null;
  const note = optionalText(formData, "notes");
  // "new" creates a brand or version together with the purchase; empty keeps the item's preferred one.
  const variantChoice = text(formData, "productVariantId");
  const productVariantId = variantChoice && variantChoice !== "new" ? numberValue(formData, "productVariantId") : null;

  if (!itemTypeId || quantity <= 0) {
    redirect("/inventory/add?mode=purchase&error=Choose%20an%20item%20and%20enter%20how%20many%20you%20bought.");
  }

  try {
    db.transaction(() => {
      const chosenVariantId =
        variantChoice === "new"
          ? createVariant(db, {
              itemTypeId,
              ...variantFieldsFrom(formData, "new"),
              preferred: text(formData, "newPreferred") === "yes",
              userId: user.id
            }).id
          : productVariantId;

      addItemStock(db, {
        itemTypeId,
        productVariantId: chosenVariantId,
        quantity,
        locationId,
        purchaseDate,
        expirationDate,
        unitPrice,
        currency,
        notes: note,
        movementType: "purchase",
        reason: note ?? "Purchase",
        userId: user.id
      });
    })();
  } catch (error) {
    if (error instanceof InventoryMutationError || error instanceof VariantMutationError) {
      redirect(`/inventory/add?mode=purchase&item=${itemTypeId}&error=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect("/inventory");
}

export async function createVariantAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/inventory");

  let imagePath: string | null;
  try {
    imagePath = await saveUploadedImage(fileValue(formData, "image"));
  } catch (error) {
    variantActionError(itemTypeId, error instanceof Error ? error.message : "The image could not be saved.");
  }

  try {
    createVariant(db, {
      itemTypeId,
      ...variantFieldsFrom(formData),
      imagePath,
      preferred: text(formData, "preferred") === "yes",
      userId: user.id
    });
  } catch (error) {
    if (imagePath) await removeUploadedImage(imagePath).catch(() => undefined);
    if (error instanceof VariantMutationError) variantActionError(itemTypeId, error.message);
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(variantDetailPath(itemTypeId, { name: "variantNotice", value: "added" }));
}

export async function updateVariantAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  const variantId = numberValue(formData, "variantId");
  if (!itemTypeId) redirect("/inventory");
  const removeImage = text(formData, "removeImage") === "yes";

  let uploadedImagePath: string | null = null;
  try {
    uploadedImagePath = await saveUploadedImage(fileValue(formData, "image"));
  } catch (error) {
    variantActionError(itemTypeId, error instanceof Error ? error.message : "The image could not be saved.");
  }

  let result: ReturnType<typeof updateVariant>;
  try {
    result = updateVariant(db, {
      itemTypeId,
      variantId,
      ...variantFieldsFrom(formData),
      imagePath: uploadedImagePath ?? (removeImage ? null : undefined),
      userId: user.id
    });
  } catch (error) {
    if (uploadedImagePath) await removeUploadedImage(uploadedImagePath).catch(() => undefined);
    if (error instanceof VariantMutationError) variantActionError(itemTypeId, error.message);
    throw error;
  }

  // The first variant of an item shares its image file with the item, so only delete unreferenced files.
  if (result.previousImagePath && result.previousImagePath !== result.imagePath) {
    await removeImageIfUnreferenced(result.previousImagePath);
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(variantDetailPath(itemTypeId, { name: "variantNotice", value: "updated" }));
}

export async function setPreferredVariantAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  const variantId = numberValue(formData, "variantId");
  if (!itemTypeId) redirect("/inventory");

  try {
    setPreferredVariant(db, itemTypeId, variantId, user.id);
  } catch (error) {
    if (error instanceof VariantMutationError) variantActionError(itemTypeId, error.message);
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(variantDetailPath(itemTypeId, { name: "variantNotice", value: "preferred" }));
}

export async function archiveVariantAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  const variantId = numberValue(formData, "variantId");
  if (!itemTypeId) redirect("/inventory");

  try {
    archiveVariant(db, itemTypeId, variantId, user.id);
  } catch (error) {
    if (error instanceof VariantMutationError) variantActionError(itemTypeId, error.message);
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(variantDetailPath(itemTypeId, { name: "variantNotice", value: "archived" }));
}

export async function restoreVariantAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  const variantId = numberValue(formData, "variantId");
  if (!itemTypeId) redirect("/inventory");

  try {
    restoreVariant(db, itemTypeId, variantId, user.id);
  } catch (error) {
    if (error instanceof VariantMutationError) variantActionError(itemTypeId, error.message);
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(variantDetailPath(itemTypeId, { name: "variantNotice", value: "restored" }));
}

export async function setBatchQuantityAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/inventory");

  try {
    setBatchQuantity(db, {
      requireReason: getPreferences(db).requireCorrectionReason,
      batchId: numberValue(formData, "batchId"),
      quantity: optionalNumberValue(formData, "quantity") ?? Number.NaN,
      reason: optionalText(formData, "reason"),
      userId: user.id
    });
  } catch (error) {
    batchActionError(formData, error);
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(batchDetailPath(formData, { name: "batchNotice", value: "amountSet" }));
}

export async function finishBatchAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/inventory");

  try {
    finishBatch(db, { batchId: numberValue(formData, "batchId"), reason: optionalText(formData, "reason"), userId: user.id });
  } catch (error) {
    batchActionError(formData, error);
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(batchDetailPath(formData, { name: "batchNotice", value: "finished" }));
}

export async function disposeBatchAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/inventory");
  const kind = text(formData, "kind") === "expired" ? "expired" : "discarded";

  try {
    disposeBatchStock(db, {
      batchId: numberValue(formData, "batchId"),
      quantity: optionalNumberValue(formData, "quantity") ?? Number.NaN,
      kind,
      reason: optionalText(formData, "reason"),
      userId: user.id
    });
  } catch (error) {
    batchActionError(formData, error);
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(batchDetailPath(formData, { name: "batchNotice", value: kind }));
}

export async function transferBatchAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/inventory");

  try {
    transferBatchStock(db, {
      batchId: numberValue(formData, "batchId"),
      toLocationId: numberValue(formData, "toLocationId"),
      quantity: optionalNumberValue(formData, "quantity") ?? Number.NaN,
      userId: user.id
    });
  } catch (error) {
    batchActionError(formData, error);
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(batchDetailPath(formData, { name: "batchNotice", value: "moved" }));
}

export async function updateBatchDetailsAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  if (!itemTypeId) redirect("/inventory");

  try {
    updateBatchDetails(db, {
      currency: resolveCurrency(getPreferences(db).currency, await getLocale()),
      batchId: numberValue(formData, "batchId"),
      purchaseDate: optionalText(formData, "purchaseDate"),
      expirationDate: optionalText(formData, "expirationDate"),
      unitPrice: optionalNumberValue(formData, "unitPrice"),
      notes: optionalText(formData, "notes"),
      userId: user.id
    });
  } catch (error) {
    batchActionError(formData, error);
  }

  revalidateInventorySurfaces(itemTypeId);
  redirect(batchDetailPath(formData, { name: "batchNotice", value: "detailsSaved" }));
}

// Undo from the history page (no itemTypeId) or the item page (itemTypeId set). Undoes one movement, or the
// whole operation when the entry has an operation id.
export async function reverseHistoryEntryAction(formData: FormData) {
  const user = await requireUser();
  const itemTypeId = numberValue(formData, "itemTypeId");
  const operationId = text(formData, "operationId");
  const movementId = numberValue(formData, "movementId");
  const view = historyQuery(parseHistoryView(new URLSearchParams(text(formData, "view"))));
  const back = (name: "error" | "notice", value: string) =>
    itemTypeId > 0
      ? `/inventory/${itemTypeId}?${name === "error" ? "batchError" : "batchNotice"}=${encodeURIComponent(value)}`
      : `/history?${view ? view + "&" : ""}${name}=${name === "error" ? historyUndoCode(value) : encodeURIComponent(value)}`;

  try {
    if (operationId) reverseOperation(db, { operationId, userId: user.id });
    else reverseMovement(db, { movementId, userId: user.id });
  } catch (error) {
    if (error instanceof InventoryMutationError) redirect(back("error", error.message));
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId > 0 ? itemTypeId : undefined);
  redirect(back("notice", "undone"));
}

// ---------------------------------------------------------------------------------------------------------
// Shopping list (WP5). Domain rules live in lib/shopping.ts; these actions read the form, call them, and
// revalidate. Forms carry a hidden `view` field (the category filter and grouping in the query string) so an
// error redirect returns to the same view of the list.

function shoppingView(formData: FormData) {
  const query = new URLSearchParams(text(formData, "view"));
  return parseShoppingView({ category: query.get("category"), group: query.get("group") });
}

function shoppingError(formData: FormData, message: string): never {
  const query = new URLSearchParams(shoppingViewQuery(shoppingView(formData)));
  query.set("error", message);
  redirect(`/shopping-list?${query}`);
}

function revalidateShoppingSurfaces() {
  revalidatePath("/dashboard");
  revalidatePath("/shopping-list");
  revalidatePath("/shopping-list/print");
}

function runShoppingMutation<T>(formData: FormData, mutation: () => T): T {
  try {
    return mutation();
  } catch (error) {
    if (error instanceof ShoppingMutationError || error instanceof InventoryMutationError || error instanceof VariantMutationError) {
      shoppingError(formData, error.message);
    }
    throw error;
  }
}

export async function addManualShoppingItemAction(formData: FormData) {
  await requireUser();
  runShoppingMutation(formData, () =>
    addManualItem(db, {
      itemTypeId: numberValue(formData, "itemTypeId") || null,
      quantity: numberValue(formData, "quantity", 1),
      notes: optionalText(formData, "notes")
    })
  );
  revalidateShoppingSurfaces();
}

export async function updateShoppingItemAction(formData: FormData) {
  await requireUser();
  runShoppingMutation(formData, () =>
    updateManualItem(db, {
      id: numberValue(formData, "listId"),
      itemTypeId: numberValue(formData, "itemTypeId") || null,
      quantity: numberValue(formData, "quantity", 1),
      notes: optionalText(formData, "notes")
    })
  );
  revalidateShoppingSurfaces();
}

export async function removeShoppingItemAction(formData: FormData) {
  await requireUser();
  runShoppingMutation(formData, () => removeManualItem(db, numberValue(formData, "listId")));
  revalidateShoppingSurfaces();
}

export async function completeShoppingItemAction(formData: FormData) {
  await requireUser();
  runShoppingMutation(formData, () => completeFreeFormItem(db, numberValue(formData, "listId")));
  revalidateShoppingSurfaces();
}

export async function unmarkShoppingItemAction(formData: FormData) {
  await requireUser();
  runShoppingMutation(formData, () => unmarkPurchasedItem(db, numberValue(formData, "listId")));
  revalidateShoppingSurfaces();
}

export async function confirmShoppingItemAction(formData: FormData) {
  const user = await requireUser();
  const listId = numberValue(formData, "listId");
  const itemTypeId = numberValue(formData, "itemTypeId");
  const quantity = Math.max(numberValue(formData, "quantity"), 0);
  // "new" creates a brand or version together with the purchase; empty keeps the item's preferred one.
  const variantChoice = text(formData, "productVariantId");
  const productVariantId = variantChoice && variantChoice !== "new" ? numberValue(formData, "productVariantId") : null;

  if (!itemTypeId || quantity <= 0) shoppingError(formData, "Choose an item and enter how many you bought.");

  const currency = resolveCurrency(getPreferences(db).currency, await getLocale());
  const unitPrice = optionalNumberValue(formData, "unitPrice");
  runShoppingMutation(formData, () =>
    db.transaction(() => {
      const result = confirmShoppingItem(db, {
        listId,
        itemTypeId,
        quantity,
        expectedQuantity: optionalNumberValue(formData, "expectedQuantity"),
        productVariantId:
          variantChoice === "new"
            ? createVariant(db, {
                itemTypeId,
                ...variantFieldsFrom(formData, "new"),
                preferred: text(formData, "newPreferred") === "yes",
                userId: user.id
              }).id
            : productVariantId,
        locationId: numberValue(formData, "locationId") || null,
        purchaseDate: optionalText(formData, "purchaseDate"),
        expirationDate: optionalText(formData, "expirationDate"),
        unitPrice,
        currency,
        notes: optionalText(formData, "notes"),
        userId: user.id
      });
      return result;
    })()
  );

  revalidateInventorySurfaces(itemTypeId);
}

export async function hideShoppingSuggestionAction(formData: FormData) {
  await requireUser();
  runShoppingMutation(formData, () => hideSuggestion(db, numberValue(formData, "itemTypeId")));
  revalidateShoppingSurfaces();
}

export async function restoreShoppingSuggestionAction(formData: FormData) {
  await requireUser();
  runShoppingMutation(formData, () => restoreSuggestion(db, numberValue(formData, "itemTypeId")));
  revalidateShoppingSurfaces();
}

export async function setShoppingSuggestionQuantityAction(formData: FormData) {
  await requireUser();
  runShoppingMutation(formData, () => setSuggestionQuantity(db, numberValue(formData, "itemTypeId"), numberValue(formData, "quantity")));
  revalidateShoppingSurfaces();
}

export async function createCategoryAction(formData: FormData) {
  await requireUser();

  const name = text(formData, "name");
  const parentCategoryId = numberValue(formData, "parentCategoryId") || null;
  const icon = optionalText(formData, "icon");
  const sortOrder = formData.has("sortOrder") ? numberValue(formData, "sortOrder") : 0;
  let categoryKey = optionalCategoryKeyValue(formData) ?? "custom";

  if (!name) settingsActionError(formData, "Add a category name.");
  if (parentCategoryId) {
    const parent = db
      .prepare("SELECT category_key as categoryKey, parent_category_id as parentCategoryId, is_archived as isArchived FROM categories WHERE id = ?")
      .get(parentCategoryId) as { categoryKey: CategoryKey; parentCategoryId: number | null; isArchived: number } | undefined;
    if (!parent || parent.isArchived) {
      settingsActionError(formData, "Choose an active group for this smaller group.");
      return;
    }
    if (parent.parentCategoryId) settingsActionError(formData, "Choose a top-level group for this smaller group.");
    categoryKey = optionalCategoryKeyValue(formData) ?? parent.categoryKey;
  }

  db.prepare(
    `INSERT INTO categories (name, category_key, parent_category_id, icon, sort_order)
     VALUES (?, ?, ?, ?, ?)`
  ).run(name, categoryKey, parentCategoryId, icon, sortOrder);

  revalidateManagementSurfaces();
  redirectToSettingsReturn(formData);
}

export async function updateCategoryAction(formData: FormData) {
  await requireUser();

  const categoryId = numberValue(formData, "categoryId");
  const name = text(formData, "name");
  const parentCategoryId = numberValue(formData, "parentCategoryId") || null;

  if (!categoryId || !name) settingsActionError(formData, "Choose a category and add a name.");
  if (parentCategoryId === categoryId) settingsActionError(formData, "A category cannot be its own subcategory.");

  const existing = db
    .prepare("SELECT category_key as categoryKey, icon, sort_order as sortOrder FROM categories WHERE id = ?")
    .get(categoryId) as { categoryKey: CategoryKey; icon: string | null; sortOrder: number } | undefined;
  if (!existing) {
    settingsActionError(formData, "Choose a category to update.");
    return;
  }

  let categoryKey = optionalCategoryKeyValue(formData) ?? existing.categoryKey;
  if (parentCategoryId) {
    const parent = db
      .prepare("SELECT category_key as categoryKey, parent_category_id as parentCategoryId, is_archived as isArchived FROM categories WHERE id = ?")
      .get(parentCategoryId) as { categoryKey: CategoryKey; parentCategoryId: number | null; isArchived: number } | undefined;
    if (!parent || parent.isArchived) {
      settingsActionError(formData, "Choose an active group for this smaller group.");
      return;
    }
    if (parent.parentCategoryId) settingsActionError(formData, "Choose a top-level group for this smaller group.");
    categoryKey = optionalCategoryKeyValue(formData) ?? parent.categoryKey;
  }

  const icon = formData.has("icon") ? optionalText(formData, "icon") : existing.icon;
  const sortOrder = formData.has("sortOrder") ? numberValue(formData, "sortOrder") : existing.sortOrder;

  db.prepare(
    `UPDATE categories
     SET name = ?, category_key = ?, parent_category_id = ?, icon = ?, sort_order = ?
     WHERE id = ?`
  ).run(name, categoryKey, parentCategoryId, icon, sortOrder, categoryId);

  revalidateManagementSurfaces();
  redirectToSettingsReturn(formData);
}

export async function archiveCategoryAction(formData: FormData) {
  await requireUser();

  const categoryId = numberValue(formData, "categoryId");
  if (!categoryId) settingsActionError(formData, "Choose a category to archive.");

  const activeItems = db
    .prepare("SELECT COUNT(*) as count FROM item_types WHERE category_id = ? AND is_archived = 0")
    .get(categoryId) as { count: number };
  if (activeItems.count > 0) settingsActionError(formData, "Move or archive items in this category first.");

  const activeChildren = db
    .prepare(
      `SELECT COUNT(*) as count
       FROM categories parent
       JOIN categories child ON child.parent_category_id = parent.id
       WHERE parent.id = ? AND parent.parent_category_id IS NULL AND child.is_archived = 0`
    )
    .get(categoryId) as { count: number };
  if (activeChildren.count > 0) settingsActionError(formData, "Archive this category's subcategories first.");

  db.prepare("UPDATE categories SET is_archived = 1 WHERE id = ?").run(categoryId);

  revalidateManagementSurfaces();
  redirectToSettingsReturn(formData);
}

export async function restoreCategoryAction(formData: FormData) {
  await requireUser();

  const categoryId = numberValue(formData, "categoryId");
  if (!categoryId) settingsActionError(formData, "Choose a category to restore.");

  db.transaction(() => {
    const category = db
      .prepare("SELECT parent_category_id as parentCategoryId FROM categories WHERE id = ?")
      .get(categoryId) as { parentCategoryId: number | null } | undefined;
    if (category?.parentCategoryId) {
      db.prepare("UPDATE categories SET is_archived = 0 WHERE id = ?").run(category.parentCategoryId);
    }
    db.prepare("UPDATE categories SET is_archived = 0 WHERE id = ?").run(categoryId);
  })();

  revalidateManagementSurfaces();
  redirectToSettingsReturn(formData);
}

export async function createLocationAction(formData: FormData) {
  await requireUser();

  const name = text(formData, "name");
  const description = optionalText(formData, "description");

  if (!name) settingsActionError(formData, "Add a location name.");

  db.prepare("INSERT INTO storage_locations (name, description) VALUES (?, ?)").run(name, description);

  revalidateManagementSurfaces();
  redirectToSettingsReturn(formData);
}

export async function updateLocationAction(formData: FormData) {
  await requireUser();

  const locationId = numberValue(formData, "locationId");
  const name = text(formData, "name");
  const description = optionalText(formData, "description");

  if (!locationId || !name) settingsActionError(formData, "Choose a location and add a name.");

  db.prepare("UPDATE storage_locations SET name = ?, description = ? WHERE id = ?").run(name, description, locationId);

  revalidateManagementSurfaces();
  redirectToSettingsReturn(formData);
}

export async function archiveLocationAction(formData: FormData) {
  await requireUser();

  const locationId = numberValue(formData, "locationId");
  if (!locationId) settingsActionError(formData, "Choose a location to archive.");

  const activeItems = db
    .prepare("SELECT COUNT(*) as count FROM item_types WHERE default_location_id = ? AND is_archived = 0")
    .get(locationId) as { count: number };
  if (activeItems.count > 0) settingsActionError(formData, "Move or archive items using this location first.");

  const stockedBatches = db
    .prepare("SELECT COUNT(*) as count FROM inventory_batches WHERE location_id = ? AND quantity > 0")
    .get(locationId) as { count: number };
  if (stockedBatches.count > 0) settingsActionError(formData, "Move or use stock stored in this location first.");

  db.prepare("UPDATE storage_locations SET is_archived = 1 WHERE id = ?").run(locationId);

  revalidateManagementSurfaces();
  redirectToSettingsReturn(formData);
}

export async function restoreLocationAction(formData: FormData) {
  await requireUser();

  const locationId = numberValue(formData, "locationId");
  if (!locationId) settingsActionError(formData, "Choose a location to restore.");

  db.prepare("UPDATE storage_locations SET is_archived = 0 WHERE id = ?").run(locationId);

  revalidateManagementSurfaces();
  redirectToSettingsReturn(formData);
}

export async function exportInventoryCsv() {
  await requireUser();
  const { t, text: translate, unitLabel } = await getTranslator();
  const rows = getInventoryItems();
  const body = rows.map((row) => [
    row.name,
    translate(row.categoryName),
    row.currentQuantity,
    row.targetQuantity,
    row.minimumQuantity,
    unitLabel(row.unit),
    t.status[row.status]
  ]);

  return toCsv([t.csv.header, ...body]);
}

// ---------------------------------------------------------------------------------------------------------
// Account and security (WP8). Domain rules live in lib/account.ts; these actions only read the form, call
// them, and redirect with a result code. Result codes (not free text) travel in the query string and are
// mapped to localized copy by app/settings/account/page.tsx, so a crafted link cannot show arbitrary text.

const ACCOUNT_PATH = "/settings/account";

function accountRedirect(kind: "error" | "saved", code: string): never {
  redirect(`${ACCOUNT_PATH}?${kind}=${encodeURIComponent(code)}`);
}

function accountError(error: unknown): never {
  if (error instanceof AccountError) accountRedirect("error", error.code);
  throw error;
}

function revalidateAccountSurfaces() {
  revalidatePath("/settings");
  revalidatePath(ACCOUNT_PATH);
}

export async function changePasswordAction(formData: FormData) {
  const user = await requireUser();

  try {
    changePassword(db, {
      userId: user.id,
      currentToken: await getSessionToken(),
      currentPassword: String(formData.get("currentPassword") ?? ""),
      newPassword: String(formData.get("newPassword") ?? ""),
      confirmPassword: String(formData.get("confirmPassword") ?? ""),
      clientKey: await getClientKey()
    });
  } catch (error) {
    accountError(error);
  }

  revalidateAccountSurfaces();
  accountRedirect("saved", "password");
}

export async function revokeSessionAction(formData: FormData) {
  const user = await requireUser();

  try {
    revokeSession(db, user.id, text(formData, "handle"), await getSessionToken());
  } catch (error) {
    accountError(error);
  }

  revalidateAccountSurfaces();
  accountRedirect("saved", "sessionRevoked");
}

export async function revokeOtherSessionsAction() {
  const user = await requireUser();
  revokeOtherSessions(db, user.id, await getSessionToken());

  revalidateAccountSurfaces();
  accountRedirect("saved", "otherSessionsRevoked");
}

/**
 * Erases the account and all household data, then returns to first-run setup.
 * The settings page offers the CSV export first. WP9 hook: when the full backup download exists, link it
 * from the delete-account section of app/settings/account/page.tsx next to the CSV export link.
 */
export async function deleteAccountAction(formData: FormData) {
  const user = await requireUser();

  let imagePaths: string[];
  try {
    imagePaths = deleteAccount(db, {
      userId: user.id,
      password: String(formData.get("password") ?? ""),
      confirmation: String(formData.get("confirmation") ?? ""),
      clientKey: await getClientKey()
    }).imagePaths;
  } catch (error) {
    accountError(error);
  }

  // The transaction has committed; now remove uploaded files (including any unreferenced strays).
  for (const imagePath of imagePaths) await removeUploadedImage(imagePath);
  await removeAllUploadedImages();
  seedDefaults(db);

  await clearSession();
  revalidatePath("/", "layout");
  redirect("/setup");
}

export async function restoreBackupAction(formData: FormData) {
  const user = await requireUser();
  const file = formData.get("archive");
  if (formData.get("confirm") !== "yes" || !(file instanceof File) || !file.size || file.size > maxBackupBytes) {
    redirect("/settings/data?error=invalid#restore");
  }
  const archive = new Uint8Array(await file.arrayBuffer());
  const clientKey = await getClientKey();
  try {
    confirmPassword(db, { userId: user.id, password: String(formData.get("currentPassword") ?? ""), clientKey });
    restoreBackup(db, "public/uploads", archive);
  } catch (error) {
    const code = error instanceof AccountError ? error.code : error instanceof NewerBackupError ? "newer" : "invalid";
    redirect(`/settings/data?error=${code}#restore`);
  }
  revalidatePath("/", "layout");
  if (!(await getCurrentUser())) {
    await clearSession();
    redirect("/login?notice=restored");
  }
  redirect("/settings/data?saved=restored");
}

export async function importItemsCsvAction(_previous: ImportResult, formData: FormData): Promise<ImportResult> {
  const user = await requireUser();
  const file = formData.get("csv");
  if (!(file instanceof File) || !file.size || file.size > maxCsvBytes) {
    return { imported: 0, errors: [{ row: 1, field: "CSV", message: "limit" }] };
  }
  let result: ImportResult;
  try {
    const input = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    result = importItemsCsv(db, user.id, input, await getLocale());
  } catch {
    return { imported: 0, errors: [{ row: 1, field: "CSV", message: "format" }] };
  }
  if (result.imported) revalidatePath("/", "layout");
  return result;
}

export async function updatePreferencesAction(formData: FormData) {
  await requireUser();
  const days = text(formData, "expirationAlertDays");
  try {
    updatePreferences(db, {
      currency: optionalText(formData, "currency"),
      timeZone: optionalText(formData, "timeZone"),
      expirationAlertDays: /^\d+$/.test(days) ? Number(days) : NaN,
      requireCorrectionReason: text(formData, "requireCorrectionReason") === "yes"
    });
  } catch (error) {
    if (error instanceof PreferenceError) redirect("/settings/preferences?error=invalid");
    throw error;
  }
  revalidatePath("/", "layout");
  redirect("/settings/preferences?saved=preferences");
}
