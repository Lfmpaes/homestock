import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import path from "path";
import { getOpenShoppingListRows } from "./inventory";
import { statusFor, suggestedQuantity, type StockStatus } from "./stock";

const dbPath = process.env.DATABASE_PATH ?? "./data/homestock.db";
const resolvedDbPath = path.resolve(process.cwd(), dbPath);

mkdirSync(path.dirname(resolvedDbPath), { recursive: true });

const globalForDb = globalThis as typeof globalThis & { homestockDb?: Database.Database };

export const db =
  globalForDb.homestockDb ??
  new Database(resolvedDbPath, {
    fileMustExist: false
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.homestockDb = db;
}

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export type CategoryKey = "food" | "cleaning" | "custom";
export type DashboardStats = {
  itemTypes: number;
  totalUnits: number;
  belowTarget: number;
  outOfStock: number;
  shoppingItems: number;
  movements: number;
};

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
  status: StockStatus;
  suggestedQuantity: number;
};

export type InventoryItemDetail = InventoryItem & {
  defaultLocationId: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductVariant = {
  id: number;
  itemTypeId: number;
  brand: string | null;
  commercialName: string;
  packageSize: string | null;
  packageUnit: string | null;
  barcode: string | null;
  imagePath: string | null;
  preferred: boolean;
  notes: string | null;
  quantity: number;
  locationNames: string | null;
  nearestExpiration: string | null;
};

export type Movement = {
  id: number;
  itemName: string;
  productName: string;
  movementType: string;
  quantityDelta: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string | null;
  createdAt: string;
};

export type ShoppingListItem = {
  id: number;
  itemTypeId: number | null;
  itemName: string;
  categoryName: string | null;
  source: "auto" | "manual";
  requestedQuantity: number;
  currentQuantity: number;
  targetQuantity: number | null;
  status: string;
  notes: string | null;
};

export type ManagedCategory = {
  id: number;
  name: string;
  categoryKey: CategoryKey;
  parentCategoryId: number | null;
  icon: string | null;
  isDefault: boolean;
  isArchived: boolean;
  sortOrder: number;
  itemCount: number;
  childCount: number;
};

export type ManagedLocation = {
  id: number;
  name: string;
  description: string | null;
  isArchived: boolean;
  itemCount: number;
  batchCount: number;
};

type CountRow = { count: number };
type IdRow = { id: number };

function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category_key TEXT NOT NULL DEFAULT 'custom',
      parent_category_id INTEGER REFERENCES categories(id),
      icon TEXT,
      is_default INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS storage_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      is_archived INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS item_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      name TEXT NOT NULL,
      control_unit TEXT NOT NULL DEFAULT 'unit',
      target_quantity REAL,
      minimum_quantity REAL,
      default_location_id INTEGER REFERENCES storage_locations(id),
      image_path TEXT,
      notes TEXT,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_type_id INTEGER NOT NULL REFERENCES item_types(id) ON DELETE CASCADE,
      brand TEXT,
      commercial_name TEXT NOT NULL,
      package_size TEXT,
      package_unit TEXT,
      barcode TEXT,
      image_path TEXT,
      preferred INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
      location_id INTEGER REFERENCES storage_locations(id),
      quantity REAL NOT NULL DEFAULT 0 CHECK (quantity >= 0),
      purchase_date TEXT,
      expiration_date TEXT,
      unit_price REAL,
      currency TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_variant_id INTEGER NOT NULL REFERENCES product_variants(id),
      batch_id INTEGER REFERENCES inventory_batches(id),
      movement_type TEXT NOT NULL,
      quantity_delta REAL NOT NULL,
      quantity_before REAL NOT NULL,
      quantity_after REAL NOT NULL,
      reason TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS shopping_list_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_type_id INTEGER REFERENCES item_types(id) ON DELETE CASCADE,
      source TEXT NOT NULL CHECK (source IN ('auto', 'manual')),
      requested_quantity REAL NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'open',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function seedDefaults() {
  const count = db.prepare("SELECT COUNT(*) as count FROM categories").get() as CountRow;
  if (count.count > 0) return;

  const insertCategory = db.prepare(
    "INSERT INTO categories (name, category_key, icon, is_default, sort_order) VALUES (?, ?, ?, 1, ?)"
  );
  insertCategory.run("Food", "food", "kitchen", 1);
  insertCategory.run("Cleaning", "cleaning", "cleaning_services", 2);

  const insertSubcategory = db.prepare(
    "INSERT INTO categories (name, category_key, parent_category_id, icon, is_default, sort_order) VALUES (?, ?, ?, ?, 1, ?)"
  );
  const food = db.prepare("SELECT id FROM categories WHERE category_key = 'food'").get() as IdRow;
  const cleaning = db.prepare("SELECT id FROM categories WHERE category_key = 'cleaning'").get() as IdRow;

  insertSubcategory.run("Beverages", "food", food.id, "local_drink", 1);
  insertSubcategory.run("Dairy", "food", food.id, "grocery", 2);
  insertSubcategory.run("Pantry Staples", "food", food.id, "shelves", 3);
  insertSubcategory.run("Laundry", "cleaning", cleaning.id, "local_laundry_service", 1);
  insertSubcategory.run("Kitchen Cleaning", "cleaning", cleaning.id, "countertops", 2);
  insertSubcategory.run("Bathroom Cleaning", "cleaning", cleaning.id, "bathroom", 3);

  const insertLocation = db.prepare("INSERT INTO storage_locations (name, description) VALUES (?, ?)");
  insertLocation.run("Pantry", "Dry food and household supplies");
  insertLocation.run("Refrigerator", "Cold food storage");
  insertLocation.run("Laundry Room", "Cleaning and laundry products");
  insertLocation.run("Bathroom Cabinet", "Bathroom cleaning products");
}

migrate();
seedDefaults();

export function hasUsers() {
  const row = db.prepare("SELECT COUNT(*) as count FROM users").get() as CountRow;
  return row.count > 0;
}

export function getCategories() {
  return db
    .prepare(
      `SELECT id, name, category_key as categoryKey, parent_category_id as parentCategoryId, icon
       FROM categories
       WHERE is_archived = 0
       ORDER BY sort_order, name`
    )
    .all() as Array<{ id: number; name: string; categoryKey: CategoryKey; parentCategoryId: number | null; icon: string | null }>;
}

export function getLocations() {
  return db
    .prepare("SELECT id, name, description FROM storage_locations WHERE is_archived = 0 ORDER BY name")
    .all() as Array<{ id: number; name: string; description: string | null }>;
}

export function getManagedCategories() {
  const rows = db
    .prepare(
      `SELECT
        c.id,
        c.name,
        c.category_key as categoryKey,
        c.parent_category_id as parentCategoryId,
        c.icon,
        c.is_default as isDefault,
        c.is_archived as isArchived,
        c.sort_order as sortOrder,
        COUNT(DISTINCT it.id) as itemCount,
        COUNT(DISTINCT child.id) as childCount
      FROM categories c
      LEFT JOIN item_types it ON it.category_id = c.id AND it.is_archived = 0
      LEFT JOIN categories child ON child.parent_category_id = c.id
      GROUP BY c.id
      ORDER BY c.parent_category_id IS NOT NULL, c.sort_order, c.name`
    )
    .all() as Array<Omit<ManagedCategory, "isDefault" | "isArchived"> & { isDefault: number; isArchived: number }>;

  return rows.map((row) => ({
    ...row,
    isDefault: row.isDefault === 1,
    isArchived: row.isArchived === 1
  }));
}

export function getManagedLocations() {
  const rows = db
    .prepare(
      `SELECT
        sl.id,
        sl.name,
        sl.description,
        sl.is_archived as isArchived,
        COUNT(DISTINCT it.id) as itemCount,
        COUNT(DISTINCT ib.id) as batchCount
      FROM storage_locations sl
      LEFT JOIN item_types it ON it.default_location_id = sl.id AND it.is_archived = 0
      LEFT JOIN inventory_batches ib ON ib.location_id = sl.id AND ib.quantity > 0
      GROUP BY sl.id
      ORDER BY sl.name`
    )
    .all() as Array<Omit<ManagedLocation, "isArchived"> & { isArchived: number }>;

  return rows.map((row) => ({
    ...row,
    isArchived: row.isArchived === 1
  }));
}

function mapInventoryItem(row: {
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
}): InventoryItem {
  const currentQuantity = row.currentQuantity ?? 0;
  const quantityToAdd = suggestedQuantity(currentQuantity, row.targetQuantity);

  return {
    ...row,
    currentQuantity,
    isArchived: row.isArchived === 1,
    status: statusFor(currentQuantity, row.targetQuantity, row.minimumQuantity),
    suggestedQuantity: quantityToAdd
  };
}

export function getInventoryItems(filter?: {
  categoryKey?: CategoryKey;
  attentionOnly?: boolean;
  query?: string;
  archived?: boolean;
}) {
  const rows = db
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
        it.image_path as imagePath,
        sl.name as locationName,
        COALESCE(SUM(ib.quantity), 0) as currentQuantity,
        COUNT(DISTINCT pv.id) as variantsCount,
        it.is_archived as isArchived
      FROM item_types it
      JOIN categories c ON c.id = it.category_id
      LEFT JOIN storage_locations sl ON sl.id = it.default_location_id
      LEFT JOIN product_variants pv ON pv.item_type_id = it.id AND pv.is_archived = 0
      LEFT JOIN inventory_batches ib ON ib.product_variant_id = pv.id
      WHERE it.is_archived = ?
        AND (? IS NULL OR c.category_key = ?)
        AND (? IS NULL OR it.name LIKE ? OR pv.brand LIKE ? OR pv.commercial_name LIKE ?)
      GROUP BY it.id
      ORDER BY it.updated_at DESC, it.name ASC`
    )
    .all(
      filter?.archived ? 1 : 0,
      filter?.categoryKey ?? null,
      filter?.categoryKey ?? null,
      filter?.query ? `%${filter.query}%` : null,
      filter?.query ? `%${filter.query}%` : null,
      filter?.query ? `%${filter.query}%` : null,
      filter?.query ? `%${filter.query}%` : null
    ) as Parameters<typeof mapInventoryItem>[0][];

  const items = rows.map(mapInventoryItem);
  return filter?.attentionOnly
    ? items.filter((item) => ["below_target", "low", "out_of_stock"].includes(item.status))
    : items;
}

export function getInventoryItemDetail(id: number) {
  const row = db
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
        it.image_path as imagePath,
        it.default_location_id as defaultLocationId,
        sl.name as locationName,
        it.notes,
        it.created_at as createdAt,
        it.updated_at as updatedAt,
        it.is_archived as isArchived,
        COALESCE(SUM(CASE WHEN pv.is_archived = 0 THEN ib.quantity ELSE 0 END), 0) as currentQuantity,
        COUNT(DISTINCT CASE WHEN pv.is_archived = 0 THEN pv.id END) as variantsCount
      FROM item_types it
      JOIN categories c ON c.id = it.category_id
      LEFT JOIN storage_locations sl ON sl.id = it.default_location_id
      LEFT JOIN product_variants pv ON pv.item_type_id = it.id
      LEFT JOIN inventory_batches ib ON ib.product_variant_id = pv.id
      WHERE it.id = ?
      GROUP BY it.id`
    )
    .get(id) as
    | (Parameters<typeof mapInventoryItem>[0] & {
        defaultLocationId: number | null;
        notes: string | null;
        createdAt: string;
        updatedAt: string;
      })
    | undefined;

  if (!row) return null;
  return mapInventoryItem(row) as InventoryItemDetail;
}

export function getProductVariants(itemTypeId: number) {
  const rows = db
    .prepare(
      `SELECT
        pv.id,
        pv.item_type_id as itemTypeId,
        pv.brand,
        pv.commercial_name as commercialName,
        pv.package_size as packageSize,
        pv.package_unit as packageUnit,
        pv.barcode,
        pv.image_path as imagePath,
        pv.preferred,
        pv.notes,
        COALESCE(SUM(ib.quantity), 0) as quantity,
        GROUP_CONCAT(DISTINCT CASE WHEN ib.quantity > 0 THEN sl.name END) as locationNames,
        MIN(CASE WHEN ib.quantity > 0 THEN ib.expiration_date END) as nearestExpiration
      FROM product_variants pv
      LEFT JOIN inventory_batches ib ON ib.product_variant_id = pv.id
      LEFT JOIN storage_locations sl ON sl.id = ib.location_id
      WHERE pv.item_type_id = ? AND pv.is_archived = 0
      GROUP BY pv.id
      ORDER BY pv.preferred DESC, pv.commercial_name ASC`
    )
    .all(itemTypeId) as Array<Omit<ProductVariant, "preferred"> & { preferred: number }>;

  return rows.map((row) => ({ ...row, preferred: row.preferred === 1 }));
}

export function getDashboardStats(): DashboardStats {
  const items = getInventoryItems();
  return {
    itemTypes: items.length,
    totalUnits: items.reduce((sum, item) => sum + item.currentQuantity, 0),
    belowTarget: items.filter((item) => ["below_target", "low"].includes(item.status)).length,
    outOfStock: items.filter((item) => item.status === "out_of_stock").length,
    shoppingItems: getShoppingListItems().filter((item) => item.status === "open").length,
    movements: (db.prepare("SELECT COUNT(*) as count FROM inventory_movements").get() as CountRow).count
  };
}

export function getMovements(limit = 50) {
  return db
    .prepare(
      `SELECT
        im.id,
        it.name as itemName,
        COALESCE(pv.brand || ' ', '') || pv.commercial_name as productName,
        im.movement_type as movementType,
        im.quantity_delta as quantityDelta,
        im.quantity_before as quantityBefore,
        im.quantity_after as quantityAfter,
        im.reason,
        im.created_at as createdAt
      FROM inventory_movements im
      JOIN product_variants pv ON pv.id = im.product_variant_id
      JOIN item_types it ON it.id = pv.item_type_id
      ORDER BY im.created_at DESC, im.id DESC
      LIMIT ?`
    )
    .all(limit) as Movement[];
}

export function getShoppingListItems() {
  const hiddenAutoIds = new Set(
    (
      db
        .prepare("SELECT item_type_id as itemTypeId FROM shopping_list_items WHERE source = 'auto' AND status = 'hidden'")
        .all() as Array<{ itemTypeId: number | null }>
    )
      .filter((item) => item.itemTypeId)
      .map((item) => item.itemTypeId)
  );
  const manual = getOpenShoppingListRows(db) as ShoppingListItem[];

  const manualAutoIds = new Set([...hiddenAutoIds, ...manual.filter((item) => item.itemTypeId).map((item) => item.itemTypeId)]);
  const suggestions = getInventoryItems()
    .filter((item) => item.suggestedQuantity > 0 && !manualAutoIds.has(item.id))
    .map((item) => ({
      id: -item.id,
      itemTypeId: item.id,
      itemName: item.name,
      categoryName: item.categoryName,
      source: "auto" as const,
      requestedQuantity: item.suggestedQuantity,
      currentQuantity: item.currentQuantity,
      targetQuantity: item.targetQuantity,
      status: "open",
      notes: "Added because stock is low"
    }));

  return [...suggestions, ...manual];
}
