import type Database from "better-sqlite3";
import type { CsvCell } from "./csv.ts";
import { addItemStock } from "./inventory.ts";
import { suggestedQuantity } from "./stock.ts";
import { variantLabel } from "./variants.ts";

// Shopping list lifecycle (v1.0 WP5). Rules (see docs/agents/domain.md):
// - One active list. It shows automatic suggestions (computed from targets, never stored) next to the
//   household's own entries (`source = 'manual'` rows).
// - Per-suggestion state lives in `source = 'auto'` rows that are never shown as entries themselves:
//   status `hidden` (the user hid the suggestion) and status `adjusted` (the user changed its requested
//   quantity; `requested_quantity` holds the override).
// - That state belongs to the current need. It is cleared when the suggestion disappears (stock reached the
//   target, the item was archived, or its target was removed; see `pruneSuggestionState`), when the
//   suggestion is confirmed as bought, and when it is hidden (the override is dropped with it).
// - A manual entry with a saved item replaces that item's automatic suggestion while it is open.
// - Manual entries have status `open` or `purchased`. Completing a free-form entry or confirming a saved-item
//   entry makes it `purchased`; unmarking returns it to `open` and never touches stock.
// All functions take the database explicitly so tests can use their own instance.

export class ShoppingMutationError extends Error {}

// Recently bought entries stay visible (and can be unmarked) for this long, capped to the newest few.
export const BOUGHT_WINDOW_DAYS = 7;
export const BOUGHT_LIMIT = 20;

const maxNoteLength = 500;
const suggestionGone = "Shopping suggestion is no longer current.";

export type ShoppingRow = {
  // Positive: id of a `shopping_list_items` row. Negative: -itemTypeId of an automatic suggestion.
  id: number;
  itemTypeId: number | null;
  // Saved item name, or the note of a free-form entry.
  name: string;
  categoryName: string | null;
  topCategoryId: number | null;
  topCategoryName: string | null;
  // Sort keys: top-level group order, then the item's own group order.
  topCategorySort: number;
  categorySort: number;
  source: "auto" | "manual";
  requestedQuantity: number;
  // For suggestions: the quantity the targets ask for, before any override.
  neededQuantity: number | null;
  isAdjusted: boolean;
  currentQuantity: number;
  targetQuantity: number | null;
  notes: string | null;
  preferredProduct: string | null;
};

export type HiddenSuggestion = {
  itemTypeId: number;
  name: string;
  categoryName: string | null;
  neededQuantity: number;
};

export type BoughtRow = {
  id: number;
  itemTypeId: number | null;
  name: string;
  notes: string | null;
  quantity: number;
  boughtAt: string;
  // Saved items were added to stock when confirmed; unmarking does not remove that stock.
  addedStock: boolean;
};

export type ShoppingList = {
  open: ShoppingRow[];
  hidden: HiddenSuggestion[];
  bought: BoughtRow[];
};

type CandidateRow = {
  itemTypeId: number;
  name: string;
  categoryName: string;
  topCategoryId: number;
  topCategoryName: string;
  topCategorySort: number;
  categorySort: number;
  currentQuantity: number;
  targetQuantity: number;
};

type ManualRow = {
  id: number;
  itemTypeId: number | null;
  itemName: string | null;
  categoryName: string | null;
  topCategoryId: number | null;
  topCategoryName: string | null;
  topCategorySort: number | null;
  categorySort: number | null;
  requestedQuantity: number;
  currentQuantity: number | null;
  targetQuantity: number | null;
  notes: string | null;
};

const itemStockSql = `COALESCE(
  (SELECT SUM(ib.quantity)
   FROM product_variants active_pv
   JOIN inventory_batches ib ON ib.product_variant_id = active_pv.id
   WHERE active_pv.item_type_id = it.id AND active_pv.is_archived = 0),
  0
)`;

function preferredProducts(database: Database.Database) {
  const rows = database
    .prepare(
      `SELECT item_type_id as itemTypeId, brand, commercial_name as commercialName, variant_name as variantName,
              package_size as packageSize, package_unit as packageUnit
       FROM product_variants
       WHERE preferred = 1 AND is_archived = 0`
    )
    .all() as Array<{
    itemTypeId: number;
    brand: string | null;
    commercialName: string;
    variantName: string | null;
    packageSize: string | null;
    packageUnit: string | null;
  }>;

  return new Map(rows.map((row) => [row.itemTypeId, variantLabel(row)]));
}

// Active saved items with a target that stock is below: the raw material for automatic suggestions.
function suggestionCandidates(database: Database.Database, itemTypeId?: number) {
  const rows = database
    .prepare(
      `SELECT
        it.id as itemTypeId,
        it.name,
        c.name as categoryName,
        COALESCE(parent.id, c.id) as topCategoryId,
        COALESCE(parent.name, c.name) as topCategoryName,
        COALESCE(parent.sort_order, c.sort_order) as topCategorySort,
        c.sort_order as categorySort,
        ${itemStockSql} as currentQuantity,
        it.target_quantity as targetQuantity
      FROM item_types it
      JOIN categories c ON c.id = it.category_id
      LEFT JOIN categories parent ON parent.id = c.parent_category_id
      WHERE it.is_archived = 0 AND it.target_quantity IS NOT NULL AND (? IS NULL OR it.id = ?)
      ORDER BY it.name COLLATE NOCASE, it.id`
    )
    .all(itemTypeId ?? null, itemTypeId ?? null) as CandidateRow[];

  return rows.filter((row) => suggestedQuantity(row.currentQuantity, row.targetQuantity) > 0);
}

function suggestionState(database: Database.Database) {
  const rows = database
    .prepare("SELECT item_type_id as itemTypeId, status, requested_quantity as quantity FROM shopping_list_items WHERE source = 'auto' AND item_type_id IS NOT NULL")
    .all() as Array<{ itemTypeId: number; status: string; quantity: number }>;
  const hidden = new Set<number>();
  const adjusted = new Map<number, number>();
  for (const row of rows) {
    if (row.status === "hidden") hidden.add(row.itemTypeId);
    if (row.status === "adjusted" && row.quantity > 0) adjusted.set(row.itemTypeId, row.quantity);
  }
  return { hidden, adjusted };
}

function openManualItemTypeIds(database: Database.Database) {
  const rows = database
    .prepare(
      `SELECT DISTINCT sli.item_type_id as itemTypeId
       FROM shopping_list_items sli
       JOIN item_types it ON it.id = sli.item_type_id
       WHERE sli.source = 'manual' AND sli.status = 'open' AND sli.item_type_id IS NOT NULL AND it.is_archived = 0`
    )
    .all() as Array<{ itemTypeId: number }>;
  return new Set(rows.map((row) => row.itemTypeId));
}

export function getShoppingList(database: Database.Database): ShoppingList {
  const products = preferredProducts(database);
  const { hidden, adjusted } = suggestionState(database);
  const manualItemTypes = openManualItemTypeIds(database);

  const suggestions: ShoppingRow[] = [];
  const hiddenSuggestions: HiddenSuggestion[] = [];
  for (const row of suggestionCandidates(database)) {
    // An open manual entry for the same saved item takes the suggestion's place.
    if (manualItemTypes.has(row.itemTypeId)) continue;
    const needed = Math.round(suggestedQuantity(row.currentQuantity, row.targetQuantity) * 100) / 100;
    if (needed <= 0) continue;

    if (hidden.has(row.itemTypeId)) {
      hiddenSuggestions.push({ itemTypeId: row.itemTypeId, name: row.name, categoryName: row.categoryName, neededQuantity: needed });
      continue;
    }

    const override = adjusted.get(row.itemTypeId);
    suggestions.push({
      id: -row.itemTypeId,
      itemTypeId: row.itemTypeId,
      name: row.name,
      categoryName: row.categoryName,
      topCategoryId: row.topCategoryId,
      topCategoryName: row.topCategoryName,
      topCategorySort: row.topCategorySort,
      categorySort: row.categorySort,
      source: "auto",
      requestedQuantity: override ?? needed,
      neededQuantity: needed,
      isAdjusted: override !== undefined && !sameQuantity(override, needed),
      currentQuantity: row.currentQuantity,
      targetQuantity: row.targetQuantity,
      notes: null,
      preferredProduct: products.get(row.itemTypeId) ?? null
    });
  }

  const manualRows = database
    .prepare(
      `SELECT
        sli.id,
        sli.item_type_id as itemTypeId,
        it.name as itemName,
        c.name as categoryName,
        COALESCE(parent.id, c.id) as topCategoryId,
        COALESCE(parent.name, c.name) as topCategoryName,
        COALESCE(parent.sort_order, c.sort_order) as topCategorySort,
        c.sort_order as categorySort,
        sli.requested_quantity as requestedQuantity,
        CASE WHEN it.id IS NULL THEN NULL ELSE ${itemStockSql} END as currentQuantity,
        it.target_quantity as targetQuantity,
        sli.notes
      FROM shopping_list_items sli
      LEFT JOIN item_types it ON it.id = sli.item_type_id
      LEFT JOIN categories c ON c.id = it.category_id
      LEFT JOIN categories parent ON parent.id = c.parent_category_id
      WHERE sli.source = 'manual' AND sli.status = 'open' AND (sli.item_type_id IS NULL OR it.is_archived = 0)
      ORDER BY sli.created_at DESC, sli.id DESC`
    )
    .all() as ManualRow[];

  const manual: ShoppingRow[] = manualRows.map((row) => ({
    id: row.id,
    itemTypeId: row.itemTypeId,
    // A free-form entry is named by its note.
    name: row.itemName ?? row.notes ?? "",
    categoryName: row.categoryName,
    topCategoryId: row.topCategoryId,
    topCategoryName: row.topCategoryName,
    topCategorySort: row.topCategorySort ?? 0,
    categorySort: row.categorySort ?? 0,
    source: "manual",
    requestedQuantity: row.requestedQuantity,
    neededQuantity: null,
    isAdjusted: false,
    currentQuantity: row.currentQuantity ?? 0,
    targetQuantity: row.targetQuantity,
    notes: row.itemName ? row.notes : null,
    preferredProduct: row.itemTypeId ? (products.get(row.itemTypeId) ?? null) : null
  }));

  return { open: [...suggestions, ...manual], hidden: hiddenSuggestions, bought: getRecentlyBought(database) };
}

export function getRecentlyBought(database: Database.Database): BoughtRow[] {
  const rows = database
    .prepare(
      `SELECT sli.id, sli.item_type_id as itemTypeId, it.name as itemName, sli.notes,
              sli.requested_quantity as quantity, sli.updated_at as boughtAt
       FROM shopping_list_items sli
       LEFT JOIN item_types it ON it.id = sli.item_type_id
       WHERE sli.source = 'manual' AND sli.status = 'purchased' AND sli.updated_at >= datetime('now', ?)
       ORDER BY sli.updated_at DESC, sli.id DESC
       LIMIT ?`
    )
    .all(`-${BOUGHT_WINDOW_DAYS} days`, BOUGHT_LIMIT) as Array<{
    id: number;
    itemTypeId: number | null;
    itemName: string | null;
    notes: string | null;
    quantity: number;
    boughtAt: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    itemTypeId: row.itemTypeId,
    name: row.itemName ?? row.notes ?? "",
    notes: row.itemName ? row.notes : null,
    quantity: row.quantity,
    boughtAt: row.boughtAt,
    addedStock: row.itemTypeId !== null
  }));
}

// Number of entries still to buy; the dashboard shows this.
export function countOpenShoppingRows(database: Database.Database) {
  return getShoppingList(database).open.length;
}

// ---------------------------------------------------------------------------------------------------------
// Manual entries

// Items counted in kg or L can need fractions (for example 0.5), so any positive amount is accepted, rounded to 2 places.
function positiveQuantity(value: number) {
  const rounded = Math.round(value * 100) / 100;
  if (!Number.isFinite(rounded) || rounded <= 0) throw new ShoppingMutationError("Quantity must be greater than zero.");
  return rounded;
}

function sameQuantity(a: number, b: number) {
  return Math.abs(a - b) < 1e-6;
}

function cleanNote(notes: string | null | undefined) {
  const trimmed = notes?.trim() ?? "";
  if (trimmed.length > maxNoteLength) throw new ShoppingMutationError("Notes must be 500 characters or fewer.");
  return trimmed || null;
}

function requireActiveItem(database: Database.Database, itemTypeId: number) {
  const item = database.prepare("SELECT id FROM item_types WHERE id = ? AND is_archived = 0").get(itemTypeId);
  if (!item) throw new ShoppingMutationError("Item not found.");
}

export function addManualItem(database: Database.Database, input: { itemTypeId: number | null; quantity: number; notes: string | null }) {
  const notes = cleanNote(input.notes);
  if (!input.itemTypeId && !notes) throw new ShoppingMutationError("Choose an item or write a note.");
  if (input.itemTypeId) requireActiveItem(database, input.itemTypeId);
  const quantity = positiveQuantity(input.quantity);

  const result = database
    .prepare("INSERT INTO shopping_list_items (item_type_id, source, requested_quantity, notes) VALUES (?, 'manual', ?, ?)")
    .run(input.itemTypeId || null, quantity, notes);
  return Number(result.lastInsertRowid);
}

/**
 * Puts a saved item on the list from its own page. Asks for what the list would suggest, and raises the open entry
 * when there is one, so pressing again never adds a second row or lowers an amount.
 */
export function ensureItemOnList(database: Database.Database, itemTypeId: number) {
  return database.transaction(() => {
    requireActiveItem(database, itemTypeId);
    const candidate = suggestionCandidates(database, itemTypeId)[0];
    const needed = candidate ? Math.round(suggestedQuantity(candidate.currentQuantity, candidate.targetQuantity) * 100) / 100 : 0;
    const quantity = Math.max(1, suggestionState(database).adjusted.get(itemTypeId) ?? needed);
    const open = database
      .prepare("SELECT id FROM shopping_list_items WHERE source = 'manual' AND status = 'open' AND item_type_id = ? ORDER BY id LIMIT 1")
      .pluck()
      .get(itemTypeId) as number | undefined;
    if (open === undefined) return addManualItem(database, { itemTypeId, quantity, notes: null });
    database
      .prepare("UPDATE shopping_list_items SET requested_quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND requested_quantity < ?")
      .run(quantity, open, quantity);
    return open;
  }).immediate();
}

function getManualRow(database: Database.Database, id: number) {
  const row = database
    .prepare("SELECT id, item_type_id as itemTypeId, status FROM shopping_list_items WHERE id = ? AND source = 'manual'")
    .get(id) as { id: number; itemTypeId: number | null; status: string } | undefined;
  if (!row) throw new ShoppingMutationError("Shopping list item not found.");
  return row;
}

function getOpenManualRow(database: Database.Database, id: number) {
  const row = getManualRow(database, id);
  if (row.status !== "open") throw new ShoppingMutationError("Shopping list item is no longer open.");
  return row;
}

// Edits the note, requested quantity, and linked saved item of an open manual entry.
export function updateManualItem(
  database: Database.Database,
  input: { id: number; itemTypeId: number | null; quantity: number; notes: string | null }
) {
  getOpenManualRow(database, input.id);
  const notes = cleanNote(input.notes);
  if (!input.itemTypeId && !notes) throw new ShoppingMutationError("Choose an item or write a note.");
  if (input.itemTypeId) requireActiveItem(database, input.itemTypeId);
  const quantity = positiveQuantity(input.quantity);

  database
    .prepare("UPDATE shopping_list_items SET item_type_id = ?, requested_quantity = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .run(input.itemTypeId || null, quantity, notes, input.id);
}

export function removeManualItem(database: Database.Database, id: number) {
  getOpenManualRow(database, id);
  database.prepare("DELETE FROM shopping_list_items WHERE id = ?").run(id);
}

// Checks off a free-form entry. Saved-item entries add stock, so they go through `confirmShoppingItem`.
export function completeFreeFormItem(database: Database.Database, id: number) {
  const row = getOpenManualRow(database, id);
  if (row.itemTypeId !== null) throw new ShoppingMutationError("Saved items are marked as bought with their details.");
  database.prepare("UPDATE shopping_list_items SET status = 'purchased', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
}

// Puts a bought entry back on the list. Stock added when it was confirmed is left alone (it is undone
// from history), so the caller tells the user when `stockKept` is true.
export function unmarkPurchasedItem(database: Database.Database, id: number) {
  const row = getManualRow(database, id);
  if (row.status !== "purchased") throw new ShoppingMutationError("Shopping list item is not marked as bought.");
  database.prepare("UPDATE shopping_list_items SET status = 'open', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
  return { stockKept: row.itemTypeId !== null };
}

// ---------------------------------------------------------------------------------------------------------
// Automatic suggestions

// The suggestion currently shown for an item: needed, not hidden, and not replaced by a manual entry.
function currentSuggestion(database: Database.Database, itemTypeId: number) {
  const list = getShoppingList(database);
  return list.open.find((row) => row.source === "auto" && row.itemTypeId === itemTypeId) ?? null;
}

function clearSuggestionState(database: Database.Database, itemTypeId: number, statuses: Array<"hidden" | "adjusted">) {
  const placeholders = statuses.map(() => "?").join(", ");
  database
    .prepare(`DELETE FROM shopping_list_items WHERE source = 'auto' AND item_type_id = ? AND status IN (${placeholders})`)
    .run(itemTypeId, ...statuses);
}

export function hideSuggestion(database: Database.Database, itemTypeId: number) {
  database.transaction(() => {
    if (!currentSuggestion(database, itemTypeId)) throw new ShoppingMutationError(suggestionGone);
    clearSuggestionState(database, itemTypeId, ["hidden", "adjusted"]);
    database
      .prepare("INSERT INTO shopping_list_items (item_type_id, source, requested_quantity, status, notes) VALUES (?, 'auto', 0, 'hidden', 'Suggestion hidden')")
      .run(itemTypeId);
  })();
}

export function restoreSuggestion(database: Database.Database, itemTypeId: number) {
  clearSuggestionState(database, itemTypeId, ["hidden"]);
}

// Changes how many the list asks for. Asking for exactly what the targets need removes the override.
export function setSuggestionQuantity(database: Database.Database, itemTypeId: number, quantity: number) {
  const wanted = positiveQuantity(quantity);
  database.transaction(() => {
    const suggestion = currentSuggestion(database, itemTypeId);
    if (!suggestion) throw new ShoppingMutationError(suggestionGone);
    clearSuggestionState(database, itemTypeId, ["adjusted"]);
    if (sameQuantity(wanted, suggestion.neededQuantity ?? 0)) return;
    database
      .prepare("INSERT INTO shopping_list_items (item_type_id, source, requested_quantity, status, notes) VALUES (?, 'auto', ?, 'adjusted', 'Quantity changed')")
      .run(itemTypeId, wanted);
  })();
}

// Drops hidden and adjusted state for suggestions that no longer exist, so a hide or override never
// silently applies to a later, unrelated need. Safe to run repeatedly.
export function pruneSuggestionState(database: Database.Database) {
  const needed = new Set(suggestionCandidates(database).map((row) => row.itemTypeId));
  const rows = database
    .prepare("SELECT DISTINCT item_type_id as itemTypeId FROM shopping_list_items WHERE source = 'auto' AND status IN ('hidden', 'adjusted')")
    .all() as Array<{ itemTypeId: number | null }>;
  const remove = database.prepare("DELETE FROM shopping_list_items WHERE source = 'auto' AND item_type_id IS ? AND status IN ('hidden', 'adjusted')");
  database.transaction(() => {
    for (const row of rows) {
      if (row.itemTypeId === null || !needed.has(row.itemTypeId)) remove.run(row.itemTypeId);
    }
  })();
}

// ---------------------------------------------------------------------------------------------------------
// Confirming a purchase

export type ConfirmShoppingInput = {
  // Positive: manual entry id. Negative: -itemTypeId of an automatic suggestion.
  listId: number;
  itemTypeId: number;
  quantity: number;
  // The requested quantity the user saw; a stale suggestion (changed meanwhile) is refused.
  expectedQuantity?: number | null;
  productVariantId?: number | null;
  locationId?: number | null;
  purchaseDate?: string | null;
  expirationDate?: string | null;
  currency?: string | null;
  unitPrice?: number | null;
  notes?: string | null;
  userId: number | null;
};

// Marks a list entry as bought and adds the stock through `addItemStock` in one transaction. The replay
// guards live there (a manual entry must still be open) and here (a suggestion must still be shown with the
// quantity the user confirmed), so confirming twice never adds stock twice.
export function confirmShoppingItem(database: Database.Database, input: ConfirmShoppingInput) {
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new ShoppingMutationError("Purchase quantity must be greater than zero.");
  }
  if (input.unitPrice !== null && input.unitPrice !== undefined && (!Number.isFinite(input.unitPrice) || input.unitPrice < 0)) {
    throw new ShoppingMutationError("Unit price must be zero or more.");
  }

  return database.transaction(() => {
    const isSuggestion = input.listId < 0;
    if (isSuggestion) {
      if (-input.listId !== input.itemTypeId) throw new ShoppingMutationError(suggestionGone);
      const suggestion = currentSuggestion(database, input.itemTypeId);
      // The expected quantity is required: without it a replayed confirmation could add the same stock twice.
      if (!suggestion || input.expectedQuantity == null || !sameQuantity(input.expectedQuantity, suggestion.requestedQuantity)) {
        throw new ShoppingMutationError(suggestionGone);
      }
    }

    const result = addItemStock(database, {
      itemTypeId: input.itemTypeId,
      productVariantId: input.productVariantId,
      quantity: input.quantity,
      locationId: input.locationId,
      purchaseDate: input.purchaseDate,
      expirationDate: input.expirationDate,
      unitPrice: input.unitPrice,
      currency: input.currency,
      notes: input.notes?.trim() || "Marked as bought",
      movementType: "shopping_confirmed",
      reason: "Marked as bought",
      shoppingListItemId: input.listId,
      suggestionVerified: isSuggestion,
      userId: input.userId
    });

    // A confirmed suggestion starts over from the targets: the override has been used.
    if (isSuggestion) clearSuggestionState(database, input.itemTypeId, ["adjusted"]);
    return result;
  })();
}

// ---------------------------------------------------------------------------------------------------------
// Category filter and grouping (kept in the query string by the page and the exports)

export type CategoryFilter = number | "other" | null;

export type ShoppingView = { category: CategoryFilter; grouped: boolean };

export function parseShoppingView(params: { category?: string | null; group?: string | null }): ShoppingView {
  const category = params.category === "other" ? "other" : /^\d+$/.test(params.category ?? "") ? Number(params.category) : null;
  return { category, grouped: params.group === "category" };
}

export function shoppingViewQuery(view: ShoppingView, override: Partial<{ category: CategoryFilter; grouped: boolean }> = {}) {
  const category = "category" in override ? override.category : view.category;
  const grouped = "grouped" in override ? override.grouped : view.grouped;
  const query = new URLSearchParams();
  if (category !== null && category !== undefined) query.set("category", String(category));
  if (grouped) query.set("group", "category");
  return query.toString();
}

export function filterShoppingRows(rows: ShoppingRow[], category: CategoryFilter) {
  if (category === null) return rows;
  if (category === "other") return rows.filter((row) => row.topCategoryId === null);
  return rows.filter((row) => row.topCategoryId === category);
}

// Top-level groups present in the list, in the household's group order, plus whether free-form entries exist.
export function shoppingCategoryOptions(rows: ShoppingRow[]) {
  const groups = new Map<number, { id: number; name: string; sort: number }>();
  for (const row of rows) {
    if (row.topCategoryId !== null && !groups.has(row.topCategoryId)) {
      groups.set(row.topCategoryId, { id: row.topCategoryId, name: row.topCategoryName ?? "", sort: row.topCategorySort });
    }
  }
  return {
    categories: [...groups.values()].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)),
    hasOther: rows.some((row) => row.topCategoryId === null)
  };
}

export type ShoppingGroup = { key: string; label: string; rows: ShoppingRow[] };

// Groups rows by the item's own group (for example Dairy), ordered like the household's groups; entries
// without a saved item go last.
export function groupShoppingRows(rows: ShoppingRow[], otherLabel: string, translate: (value: string) => string = (value) => value) {
  const groups = new Map<string, ShoppingGroup & { sort: [number, number] }>();
  for (const row of rows) {
    const key = row.categoryName === null ? "other" : `category:${row.categoryName}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        label: row.categoryName === null ? otherLabel : translate(row.categoryName),
        rows: [],
        sort: row.categoryName === null ? [Number.MAX_SAFE_INTEGER, 0] : [row.topCategorySort, row.categorySort]
      };
      groups.set(key, group);
    }
    group.rows.push(row);
  }
  return [...groups.values()].sort((a, b) => a.sort[0] - b.sort[0] || a.sort[1] - b.sort[1] || a.label.localeCompare(b.label));
}

// ---------------------------------------------------------------------------------------------------------
// Exports

export type ShoppingTextLabels = {
  title: string;
  otherLabel: string;
  translate?: (value: string) => string;
};

function textLine(row: ShoppingRow) {
  const product = row.preferredProduct ? ` (${row.preferredProduct})` : "";
  const note = row.notes ? ` - ${row.notes}` : "";
  // Free-form entries are named by their note, so the quantity prefix is the whole line.
  return `[ ] ${row.requestedQuantity} x ${row.name}${product}${note}`;
}

// Plain text checklist. Line breaks inside names or notes are flattened so each entry stays on one line.
export function shoppingListText(rows: ShoppingRow[], view: { grouped: boolean }, labels: ShoppingTextLabels) {
  const flat = (value: string) => value.replace(/\s*[\r\n]+\s*/g, " ");
  const lines = [labels.title];
  const render = (items: ShoppingRow[]) => items.map((row) => flat(textLine(row)));

  if (view.grouped) {
    for (const group of groupShoppingRows(rows, labels.otherLabel, labels.translate)) {
      lines.push("", group.label, ...render(group.rows));
    }
  } else {
    lines.push("", ...render(rows));
  }
  return lines.join("\n") + "\n";
}

// Rows for `toCsv`. The caller passes the localized header so exports follow the interface language.
export function shoppingListCsvRows(
  rows: ShoppingRow[],
  header: readonly string[],
  translate: (value: string) => string = (value) => value
): CsvCell[][] {
  return [
    [...header],
    ...rows.map((row) => [
      row.name,
      row.categoryName ? translate(row.categoryName) : "",
      row.requestedQuantity,
      row.itemTypeId ? row.currentQuantity : null,
      row.targetQuantity,
      row.preferredProduct,
      row.notes
    ])
  ];
}
