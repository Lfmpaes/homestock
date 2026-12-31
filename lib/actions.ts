"use server";

import { actionErrorCode } from "@/lib/action-errors";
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
import { clearSession, createSession, getCurrentUser, getClientKey, getSessionToken, requireUser, secureCookies } from "./auth";
import { maxBackupBytes, NewerBackupError, restoreBackup } from "./backup";
import { importItemsCsv, maxCsvBytes, type ImportResult } from "./csv-import";
import { db, type CategoryKey } from "./db";
import { seedDefaults } from "./db-startup";
import { createTranslator, isLocale, localeCookieName } from "./i18n";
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
  createItem,
  validatePurchaseDetails,
  countImageReferences,
  ItemMutationError,
  restoreItemType,
  updateItemType
} from "./items";
import { getPreferences, PreferenceError, resolveCurrency, setOnboardingCompleted, updatePreferences } from "./preferences";
import type { FormActionState } from "./form-state";
import { applyOnboardingGroupsAndLocations, applyStarterItems } from "./onboarding";
import { getLocale } from "./locale";
import {
  addManualItem,
  completeFreeFormItem,
  confirmShoppingItem,
  ensureItemOnList,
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
import { getUploadsDir, migrateLegacyUploads, removeAllUploadedImages, removeUploadedImage, saveUploadedImage } from "./uploads";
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
  redirect(itemDetailPath(itemTypeId, { name: "error", value: actionErrorCode(message) }));
}

// Brand and version actions return to the item page, where the "Brands & sizes" panel shows their own notice or error.
function variantDetailPath(itemTypeId: number, parameter: { name: "variantError" | "variantNotice"; value: string }) {
  return `/inventory/${itemTypeId}?${parameter.name}=${encodeURIComponent(parameter.value)}`;
}

function variantActionError(itemTypeId: number, message: string): never {
  redirect(variantDetailPath(itemTypeId, { name: "variantError", value: actionErrorCode(message) }));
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
  if (error instanceof InventoryMutationError) redirect(batchDetailPath(formData, { name: "batchError", value: actionErrorCode(error.message) }));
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
  redirect(`${settingsReturnPath(formData)}?error=${actionErrorCode(message)}`);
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

  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  let userId: number;
  try {
    userId = createFirstUser(db, { username, displayName, password, confirmPassword });
  } catch (error) {
    if (error instanceof AccountError) {
      if (error.code === "accountExists") redirect("/login");
      redirect(`/setup?error=${error.code}`);
    }
    throw error;
  }

  await createSession(userId);
  redirect("/onboarding");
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

async function setLocaleCookie(formData: FormData) {
  const locale = text(formData, "locale");
  if (isLocale(locale)) {
    const cookieStore = await cookies();
    cookieStore.set(localeCookieName, locale, {
      sameSite: "lax",
      secure: secureCookies(),
      path: "/",
      maxAge: 60 * 60 * 24 * 365
    });
  }
}

export async function setLocaleAction(formData: FormData) {
  await requireUser();
  await setLocaleCookie(formData);
  revalidatePath("/", "layout");
  redirect("/settings");
}

export async function setPublicLocaleAction(formData: FormData) {
  await setLocaleCookie(formData);
  const safeReturnTo = formData.get("returnTo") === "/setup" ? "/setup" : "/login";
  revalidatePath("/", "layout");
  redirect(safeReturnTo);
}

export async function saveOnboardingPreferencesAction(formData: FormData) {
  await requireUser();
  try {
    const current = getPreferences(db);
    savePreferences(formData, current);
  } catch (error) {
    if (error instanceof PreferenceError) redirect("/onboarding?step=1&error=invalid");
    throw error;
  }
  await setLocaleCookie(formData);
  revalidatePath("/", "layout");
  redirect("/onboarding?step=2");
}

export async function saveOnboardingStructureAction(formData: FormData) {
  await requireUser();
  applyOnboardingGroupsAndLocations(db, {
    groupKeys: formData.getAll("groupKeys").map(String),
    locationKeys: formData.getAll("locationKeys").map(String)
  });
  revalidateManagementSurfaces();
  redirect("/onboarding?step=3");
}

export async function finishOnboardingAction(formData: FormData) {
  const user = await requireUser();
  const itemKeys = formData.getAll("starterItems").map(String);
  const quantities = Object.fromEntries(itemKeys.map(key => [key, optionalNumberValue(formData, `qty_${key}`) ?? NaN]));
  const { text: translate } = createTranslator(await getLocale());
  db.transaction(() => {
    if (itemKeys.length) applyStarterItems(db, { itemKeys, quantities, userId: user.id, translate });
    setOnboardingCompleted(db, true);
  })();
  revalidateInventorySurfaces();
  revalidatePath("/onboarding");
  switch (formData.get("next")) {
    case "inventory": redirect("/inventory?notice=onboardingDone");
    case "add": redirect("/inventory/add?mode=item");
    case "import": redirect("/settings/data#import");
    default: redirect("/dashboard?notice=onboardingDone");
  }
}

export async function skipOnboardingAction() {
  await requireUser();
  setOnboardingCompleted(db, true);
  revalidatePath("/dashboard");
  revalidatePath("/onboarding");
  redirect("/dashboard");
}

async function purchaseDetails(formData: FormData) {
  return {
    purchaseDate: optionalText(formData, "purchaseDate"),
    expirationDate: optionalText(formData, "expirationDate"),
    unitPrice: optionalNumberValue(formData, "unitPrice"),
    currency: resolveCurrency(getPreferences(db).currency, await getLocale())
  };
}

export async function createItemAction(formData: FormData) {
  const user = await requireUser();
  const result = await submitItem(formData, user.id);
  if (result.error !== null) redirect(`/inventory/add?mode=item&error=${actionErrorCode(result.error)}`);
  redirect("/inventory/add?mode=item&notice=itemAdded");
}

export async function createItemStateAction(_prev: FormActionState, formData: FormData): Promise<FormActionState> {
  const user = await requireUser();
  return submitItem(formData, user.id);
}

async function submitItem(formData: FormData, userId: number): Promise<FormActionState> {
  const name = text(formData, "name");
  const categoryId = numberValue(formData, "categoryId");
  const locationId = numberValue(formData, "locationId") || null;
  const unit = text(formData, "unit") || "unit";
  const targetQuantity = optionalNumberValue(formData, "targetQuantity");
  const minimumQuantity = optionalNumberValue(formData, "minimumQuantity");
  const brand = optionalText(formData, "brand");
  const commercialName = optionalText(formData, "commercialName") ?? name;
  const quantity = optionalNumberValue(formData, "quantity") ?? 0;
  const packageSize = optionalText(formData, "packageSize");
  const packageUnit = optionalText(formData, "packageUnit");
  const notes = optionalText(formData, "notes");

  const details = await purchaseDetails(formData);
  if (!name || !categoryId) return { error: "Add an item name and category.", notice: null };

  let imagePath: string | null;
  try {
    imagePath = await saveUploadedImage(fileValue(formData, "image"));
  } catch (error) {
    const message = error instanceof Error ? error.message : "The image could not be saved.";
    return { error: message, notice: null };
  }

  try {
    createItem(db, {
      name, categoryId, unit, targetQuantity, minimumQuantity, defaultLocationId: locationId,
      imagePath, notes, brand, commercialName, packageSize, packageUnit, quantity, userId, ...details
    });
  } catch (error) {
    if (imagePath) await removeUploadedImage(imagePath).catch(() => undefined);
    if (error instanceof ItemMutationError) return { error: error.message, notice: null };
    throw error;
  }

  revalidateInventorySurfaces();
  if (text(formData, "intent") === "saveAndAddAnother") {
    return { error: null, notice: "itemAdded", savedName: name, resetKey: Date.now() };
  }
  redirect("/inventory?notice=itemAdded");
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
      params.set("error", actionErrorCode(error.message));
      redirect(`/inventory?${params}`);
    }
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
}

export async function addPurchaseAction(formData: FormData) {
  const user = await requireUser();
  const result = await submitPurchase(formData, user.id, false);
  if (result.error !== null) {
    const itemTypeId = numberValue(formData, "itemTypeId");
    redirect(`/inventory/add?mode=purchase&item=${itemTypeId}&error=${actionErrorCode(result.error)}`);
  }
  redirect("/inventory/add?mode=purchase&notice=purchaseAdded");
}

export async function addPurchaseStateAction(_prev: FormActionState, formData: FormData): Promise<FormActionState> {
  const user = await requireUser();
  return submitPurchase(formData, user.id, true);
}

async function submitPurchase(formData: FormData, userId: number, allowDetail: boolean): Promise<FormActionState> {
  const itemTypeId = numberValue(formData, "itemTypeId");
  const quantity = Math.max(numberValue(formData, "quantity"), 0);
  const details = await purchaseDetails(formData);
  const locationId = numberValue(formData, "locationId") || null;
  const note = optionalText(formData, "notes");
  // "new" creates a brand or version together with the purchase; empty keeps the item's preferred one.
  const variantChoice = text(formData, "productVariantId");
  const productVariantId = variantChoice && variantChoice !== "new" ? numberValue(formData, "productVariantId") : null;

  if (!Number.isSafeInteger(itemTypeId) || itemTypeId <= 0 || quantity <= 0) {
    return { error: "Choose an item and enter how many you bought.", notice: null };
  }

  try {
    validatePurchaseDetails(details);
    db.transaction(() => {
      const chosenVariantId =
        variantChoice === "new"
          ? createVariant(db, {
              itemTypeId,
              ...variantFieldsFrom(formData, "new"),
              preferred: text(formData, "newPreferred") === "yes",
              userId
            }).id
          : productVariantId;

      addItemStock(db, {
        itemTypeId,
        productVariantId: chosenVariantId,
        quantity,
        locationId,
        ...details,
        notes: note,
        movementType: "purchase",
        reason: note ?? "Purchase",
        userId
      });
    })();
  } catch (error) {
    if (error instanceof ItemMutationError || error instanceof InventoryMutationError || error instanceof VariantMutationError) {
      return { error: error.message, notice: null };
    }
    throw error;
  }

  revalidateInventorySurfaces(itemTypeId);
  if (text(formData, "intent") === "saveAndAddAnother") {
    return { error: null, notice: "purchaseAdded", resetKey: Date.now() };
  }
  const detail = `/inventory/${itemTypeId}`;
  const destination = allowDetail && formData.get("returnTo") === detail ? detail : "/inventory";
  redirect(`${destination}?notice=purchaseAdded`);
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
      ? `/inventory/${itemTypeId}?${name === "error" ? "batchError" : "batchNotice"}=${name === "error" ? actionErrorCode(value) : encodeURIComponent(value)}`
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
  query.set("error", actionErrorCode(message));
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
    if (error instanceof ItemMutationError || error instanceof ShoppingMutationError || error instanceof InventoryMutationError || error instanceof VariantMutationError) {
      shoppingError(formData, error.message);
    }
    throw error;
  }
}

export async function addManualShoppingItemAction(formData: FormData) {
  await requireUser();
  const returnTo = text(formData, "returnTo");
  const detail = /^\/inventory\/\d+$/.test(returnTo) ? returnTo : null;
  try {
    // The item page has no amount to type: the list works it out.
    if (detail) ensureItemOnList(db, numberValue(formData, "itemTypeId"));
    else {
      addManualItem(db, {
        itemTypeId: numberValue(formData, "itemTypeId") || null,
        quantity: numberValue(formData, "quantity", 1),
        notes: optionalText(formData, "notes")
      });
    }
  } catch (error) {
    if (error instanceof ShoppingMutationError || error instanceof InventoryMutationError || error instanceof VariantMutationError) {
      if (detail) redirect(`${detail}?error=${actionErrorCode(error.message)}`);
      shoppingError(formData, error.message);
    }
    throw error;
  }
  revalidateShoppingSurfaces();
  if (detail) {
    revalidatePath(detail);
    redirect(`${detail}?notice=addedToList`);
  }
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

  const details = await purchaseDetails(formData);
  runShoppingMutation(formData, () =>
    db.transaction(() => {
      validatePurchaseDetails(details);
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
        ...details,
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
    migrateLegacyUploads();
    restoreBackup(db, getUploadsDir(), archive);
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

function savePreferences(formData: FormData, current?: ReturnType<typeof getPreferences>) {
  const days = text(formData, "expirationAlertDays");
  updatePreferences(db, {
    currency: current && !formData.has("currency") ? current.currency : optionalText(formData, "currency"),
    timeZone: current && !formData.has("timeZone") ? current.timeZone : optionalText(formData, "timeZone"),
    expirationAlertDays: current && !formData.has("expirationAlertDays")
      ? current.expirationAlertDays
      : /^\d+$/.test(days) ? Number(days) : NaN,
    requireCorrectionReason: current && !formData.has("requireCorrectionReason")
      ? current.requireCorrectionReason
      : text(formData, "requireCorrectionReason") === "yes"
  });
}

export async function updatePreferencesAction(formData: FormData) {
  await requireUser();
  try {
    savePreferences(formData);
  } catch (error) {
    if (error instanceof PreferenceError) redirect("/settings/preferences?error=invalid");
    throw error;
  }
  revalidatePath("/", "layout");
  redirect("/settings/preferences?saved=preferences");
}
