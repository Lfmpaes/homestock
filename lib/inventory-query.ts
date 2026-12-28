import type Database from "better-sqlite3";
import { householdExpirationContext } from "./preferences.ts";
import { type getExpirationContext, getItemExpirations, NO_EXPIRATION, expirationStateFor, type ItemExpiration } from "./expiration.ts";
import { statusFor, suggestedQuantity, type StockStatus } from "./stock.ts";
import { variantLabel } from "./variants.ts";

export type CategoryKey = "food" | "cleaning" | "custom";
export type InventoryItem = {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  categoryKey: CategoryKey;
  unit: string;
  targetQuantity: number | null;
  minimumQuantity: number | null;
  imagePath: string | null;
  locationName: string | null;
  currentQuantity: number;
  variantsCount: number;
  isArchived: boolean;
  expiration: ItemExpiration;
  status: StockStatus;
  suggestedQuantity: number;
};

export function mapInventoryItem(row: {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  categoryKey: CategoryKey;
  unit: string;
  targetQuantity: number | null;
  minimumQuantity: number | null;
  imagePath: string | null;
  locationName: string | null;
  currentQuantity: number | null;
  variantsCount: number;
  isArchived: number;
}, expirations: Map<number, ItemExpiration>): InventoryItem {
  const currentQuantity = row.currentQuantity ?? 0;
  const quantityToAdd = suggestedQuantity(currentQuantity, row.targetQuantity);

  return {
    ...row,
    currentQuantity,
    isArchived: row.isArchived === 1,
    expiration: expirations.get(row.id) ?? NO_EXPIRATION,
    status: statusFor(currentQuantity, row.targetQuantity, row.minimumQuantity),
    suggestedQuantity: quantityToAdd
  };
}

export const inventorySorts = ["updated", "name", "lowest_stock", "largest_gap", "nearest_expiration"] as const;
const statuses = ["adequate", "below_target", "low", "out_of_stock", "not_configured", "running_low"] as const;
const expirationFilters = ["soon", "expired", "any"] as const;

export type InventoryStatusFilter = StockStatus | "running_low";

export type InventoryView = {
  page?: number;
  q?: string;
  category?: number | CategoryKey;
  subcategory?: number;
  location?: number;
  status?: InventoryStatusFilter;
  expiring?: typeof expirationFilters[number];
  missingImage?: boolean;
  archived?: boolean;
  sort?: typeof inventorySorts[number];
};

export function parseInventoryView(params: Record<string, string | string[] | undefined>): InventoryView {
  function id(value: unknown) {
    return typeof value === "string" && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;
  }
  return {
    page: id(params.page),
    q: typeof params.q === "string" ? params.q.trim() || undefined : undefined,
    category: params.category === "food" || params.category === "cleaning" ? params.category : id(params.category),
    subcategory: id(params.subcategory),
    location: id(params.location),
    status: statuses.find(value => value === params.status),
    expiring: params.expiring === "1" ? "soon" : expirationFilters.find(value => value === params.expiring),
    missingImage: params.missingImage === "1",
    archived: params.archived === "1",
    sort: inventorySorts.find(value => value === params.sort) ?? "name"
  };
}

export function inventoryQuery(view: InventoryView) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(view)) {
    if (key === "page" && value === 1) continue;
    if (value && !(key === "sort" && value === "name")) params.set(key, value === true ? "1" : String(value));
  }
  return params.toString();
}

export function getInventoryItems(database: Database.Database, filter?: {
  categoryKey?: CategoryKey;
  attentionOnly?: boolean;
  query?: string;
  archived?: boolean;
}) {
  const items = selectInventory(database, { category: filter?.categoryKey, q: filter?.query, archived: filter?.archived }, householdExpirationContext(database), true);
  return filter?.attentionOnly
    ? items.filter((item) => ["below_target", "low", "out_of_stock"].includes(item.status))
    : items;
}

export function queryInventory(database: Database.Database, view: InventoryView = {}, context = householdExpirationContext(database)) {
  return selectInventory(database, view, context, false);
}

function selectInventory(database: Database.Database, view: InventoryView, context: ReturnType<typeof getExpirationContext>, legacyOrder: boolean) {
  // Match after grouping so a matching brand or location never reduces the displayed stock.
  const search = ["c.name", "parent.name", "it.name", "it.notes", "sl.name", "pv.brand", "pv.commercial_name", "pv.variant_name",
    "pv.barcode", "pv.notes", "CASE WHEN ib.quantity > 0 THEN ib.notes END", "bl.name"]
    .map(field => `${field} LIKE @pattern ESCAPE '!'`).join(" OR ");
  const rows = database
    .prepare(
      `SELECT
        it.id,
        it.name,
        c.id as categoryId,
        c.name as categoryName,
        c.category_key as categoryKey,
        it.control_unit as unit,
        it.target_quantity as targetQuantity,
        it.minimum_quantity as minimumQuantity,
        NULLIF(TRIM(it.image_path), '') as imagePath,
        sl.name as locationName,
        COALESCE(SUM(ib.quantity), 0) as currentQuantity,
        COUNT(DISTINCT pv.id) as variantsCount,
        it.is_archived as isArchived,
        MAX(it.updated_at, COALESCE(MAX(pv.updated_at), ''), COALESCE(MAX(ib.updated_at), '')) as lastUpdatedAt
      FROM item_types it
      JOIN categories c ON c.id = it.category_id
      LEFT JOIN categories parent ON parent.id = c.parent_category_id
      LEFT JOIN storage_locations sl ON sl.id = it.default_location_id
      LEFT JOIN product_variants pv ON pv.item_type_id = it.id AND pv.is_archived = 0
      LEFT JOIN inventory_batches ib ON ib.product_variant_id = pv.id
      LEFT JOIN storage_locations bl ON bl.id = ib.location_id AND ib.quantity > 0
      WHERE it.is_archived = @archived
        AND (@category IS NULL OR c.id = @category OR c.parent_category_id = @category OR c.category_key = @category)
        AND (@subcategory IS NULL OR (c.parent_category_id IS NOT NULL AND c.id = @subcategory))
        AND (@missing = 0 OR COALESCE(TRIM(it.image_path), '') = '')
      GROUP BY it.id
      HAVING (@location IS NULL OR it.default_location_id = @location OR MAX(bl.id = @location))
        AND (@pattern IS NULL OR MAX(${search}))
      ORDER BY ${legacyOrder ? "it.updated_at DESC, it.name ASC" : "it.name COLLATE NOCASE"}, it.id`
    ).all({
      archived: Number(!!view.archived), category: view.category ?? null, subcategory: view.subcategory ?? null,
      location: view.location ?? null, missing: Number(!!view.missingImage),
      pattern: view.q ? `%${view.q.replace(/[!%_]/g, "!$&")}%` : null
    }) as (Parameters<typeof mapInventoryItem>[0] & { lastUpdatedAt: string })[];

  const expirations = getItemExpirations(database, context);
  const items = rows.map(row => ({ ...mapInventoryItem(row, expirations), lastUpdatedAt: row.lastUpdatedAt }))
    .filter(item => {
      if (view.status === "running_low") {
        if (item.status !== "low" && item.status !== "below_target") return false;
      } else if (view.status && item.status !== view.status) {
        return false;
      }
      const state = item.expiration.state;
      if (view.expiring === "any") return state === "expired" || state === "expiring_soon";
      return !view.expiring || state === (view.expiring === "soon" ? "expiring_soon" : "expired");
    });

  // Stable sort retains the SQL name order for ties.
  return items.sort((a, b) => {
    switch (view.sort) {
      case "updated": return b.lastUpdatedAt.localeCompare(a.lastUpdatedAt);
      case "lowest_stock": return a.currentQuantity - b.currentQuantity;
      case "largest_gap": return b.suggestedQuantity - a.suggestedQuantity;
      case "nearest_expiration": return (a.expiration.nearestExpiration ?? "z").localeCompare(b.expiration.nearestExpiration ?? "z");
      default: return 0;
    }
  });
}

export type InventorySummary = {
  label: string;
  quantity: number;
  location: string | null;
  expiration: string | null;
  state: ReturnType<typeof expirationStateFor>;
};

export function inventorySummaries(database: Database.Database, ids: number[], context = householdExpirationContext(database)) {
  const rows = database.prepare(`
    SELECT pv.item_type_id AS itemId, pv.brand, pv.commercial_name AS commercialName,
      pv.variant_name AS variantName, pv.package_size AS packageSize, pv.package_unit AS packageUnit,
      sl.name AS location, ib.expiration_date AS expiration, COALESCE(SUM(ib.quantity), 0) AS quantity
    FROM product_variants pv
    JOIN inventory_batches ib ON ib.product_variant_id = pv.id AND ib.quantity > 0
    LEFT JOIN storage_locations sl ON sl.id = ib.location_id
    WHERE pv.is_archived = 0 AND pv.item_type_id IN (SELECT value FROM json_each(?))
    GROUP BY pv.id, ib.location_id, ib.expiration_date
    ORDER BY pv.preferred DESC, pv.id, ib.expiration_date IS NULL, ib.expiration_date, sl.name
  `).all(JSON.stringify(ids)) as (Parameters<typeof variantLabel>[0] & {
    itemId: number; quantity: number; location: string | null; expiration: string | null;
  })[];
  const result = new Map<number, InventorySummary[]>();
  for (const row of rows) {
    const entries = result.get(row.itemId) ?? [];
    const state = expirationStateFor(row.expiration, context);
    entries.push({ label: variantLabel(row), quantity: row.quantity, location: row.location,
      expiration: state === "none" ? null : row.expiration, state });
    result.set(row.itemId, entries);
  }
  return result;
}

const inventoryPageSize = 48;

export function getInventoryPage(database: Database.Database, view: InventoryView, context = householdExpirationContext(database)) {
  const matches = queryInventory(database, view, context);
  const totalPages = Math.max(1, Math.ceil(matches.length / inventoryPageSize));
  const page = Math.min(totalPages, Math.max(1, view.page ?? 1));
  const start = (page - 1) * inventoryPageSize;
  const items = matches.slice(start, start + inventoryPageSize);
  const summaries = inventorySummaries(database, items.map(item => item.id), context);
  return { items, summaries, page, totalPages };
}
