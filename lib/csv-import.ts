import { roundQuantity } from "./inventory.ts";
import type Database from "better-sqlite3";
import { itemColumns } from "./data-export.ts";
import { getPreferences } from "./preferences.ts";
import { getDictionary, resolveCurrency, defaultLocale, type Locale } from "./i18n.ts";
import { isTrackingUnit } from "./units.ts";

export const maxCsvBytes = 5 * 1024 ** 2;
type Issue = "format" | "limit" | "required" | "number" | "date" | "unit" | "archived" | "precision";
export type CsvError = { row: number; field: string; message: Issue };
export type ImportResult = { imported: number; errors: CsvError[] };

class ParseError extends Error {
  issue: CsvError;
  constructor(row: number, message: Issue = "format") {
    super(message);
    this.issue = { row, field: "CSV", message };
  }
}

export function parseCsv(input: string) {
  if (Buffer.byteLength(input) > maxCsvBytes) throw new ParseError(1, "limit");
  const rows: string[][] = [];
  const csv = input.replace(/^\uFEFF/, "");
  let pos = 0;
  while (pos < csv.length) {
    const row = rows.length + 1;
    if (row > 1001) throw new ParseError(row, "limit");
    const fields: string[] = [];
    do {
      if (fields.length >= 100) throw new ParseError(row);
      const start = pos;
      if (csv[pos] === '"') {
        pos++;
        while (true) {
          pos = csv.indexOf('"', pos);
          if (pos < 0) throw new ParseError(row);
          pos++;
          if (csv[pos] !== '"') break;
          pos++;
        }
        fields.push(csv.slice(start + 1, pos - 1).replaceAll('""', '"'));
      } else {
        while (pos < csv.length && !',\r\n"'.includes(csv[pos])) pos++;
        fields.push(csv.slice(start, pos));
      }
      if (pos === csv.length) break;
      const delimiter = csv[pos++];
      if (delimiter === "\n" || (delimiter === "\r" && csv[pos++] === "\n")) break;
      if (delimiter !== ",") throw new ParseError(row);
    } while (true);
    rows.push(fields);
  }
  return rows;
}

type Group = { id: number; name: string; is_archived: number; parent_category_id?: number | null; category_key?: string };
const translations = getDictionary("pt-BR").text;
function match(groups: Group[], name: string, parent?: number | null) {
  const key = name.toLowerCase();
  const eligible = groups.filter(g => g.parent_category_id === parent);
  return eligible.find(g => g.name.toLowerCase() === key) ??
    eligible.find(g => Object.hasOwn(translations, g.name) && translations[g.name].toLowerCase() === key);
}

export function importItemsCsv(database: Database.Database, userId: number, input: string, locale: Locale = defaultLocale): ImportResult {
  const currency = resolveCurrency(getPreferences(database).currency, locale);
  let rows: string[][];
  try {
    rows = parseCsv(input);
  } catch (error) {
    if (error instanceof ParseError) return { imported: 0, errors: [error.issue] };
    throw error;
  }
  const header = rows.shift()?.map(value => value.trim()) ?? [];
  if (!rows.length || !header.includes("name") || new Set(header).size !== header.length ||
      header.some(field => !itemColumns.includes(field))) {
    return { imported: 0, errors: [{ row: 1, field: "CSV", message: "format" }] };
  }
  return database.transaction(() => {
    const groups = database.prepare("SELECT id,name,is_archived,parent_category_id,category_key FROM categories").all() as Group[];
    const spots = database.prepare("SELECT id,name,is_archived FROM storage_locations").all() as Group[];
    const errors: CsvError[] = [];
    const items = rows.map((fields, index) => {
      const report = (field: string, message: Issue) => errors.push({ row: index + 2, field, message });
      const values = Object.fromEntries(header.map((field, i) => [field, fields[i]?.trim() || ""]));
      if (fields.length !== header.length || fields.some(value => value.includes("\0"))) report("CSV", "format");
      if (!values.name) report("name", "required");
      values.category ||= "Food";
      values.unit ||= "unit";
      if (!isTrackingUnit(values.unit)) report("unit", "unit");
      const date = values.expiration_date;
      if (date && (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date)) report("expiration_date", "date");
      function numeric(field: string) {
        const value = values[field];
        if (!value) return null;
        if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(Number(value))) report(field, "number");
        const parsed = Number(value);
        if (field === "unit_price" || !Number.isFinite(parsed)) return parsed;
        const rounded = roundQuantity(parsed);
        if (rounded !== parsed) report(field, "precision");
        return rounded;
      }
      const parent = match(groups, values.category, null);
      if (parent?.is_archived) report("category", "archived");
      if (parent && values.subcategory && match(groups, values.subcategory, parent.id)?.is_archived) report("subcategory", "archived");
      if (values.location && match(spots, values.location)?.is_archived) report("location", "archived");
      return { values, stock: numeric("current_quantity") ?? 0, price: numeric("unit_price"),
        target: numeric("target_quantity"), minimum: numeric("minimum_quantity") };
    });
    if (errors.length) return { imported: 0, errors };

    function category(name: string, parent?: Group) {
      const parentId = parent?.id ?? null;
      const found = match(groups, name, parentId);
      if (found) return found;
      const key = parent?.category_key ?? "custom";
      const result = database.prepare("INSERT INTO categories(name,parent_category_id,category_key) VALUES(?,?,?)").run(name,parentId,key);
      const group = { id: Number(result.lastInsertRowid), name, parent_category_id: parentId, category_key: key, is_archived: 0 };
      groups.push(group);
      return group;
    }

    for (const { values: v, stock, target, minimum, price } of items) {
      const parent = category(v.category);
      const group = v.subcategory ? category(v.subcategory, parent) : parent;
      let location = v.location ? match(spots, v.location)?.id : null;
      if (v.location && !location) {
        location = Number(database.prepare("INSERT INTO storage_locations(name) VALUES(?)").run(v.location).lastInsertRowid);
        spots.push({ name: v.location, id: location, is_archived: 0 });
      }
      const item = database.prepare(`INSERT INTO item_types
        (name,category_id,control_unit,target_quantity,minimum_quantity,default_location_id,notes) VALUES(?,?,?,?,?,?,?)`)
        .run(v.name, group.id, v.unit, target, minimum, location, v.notes || null).lastInsertRowid;
      const variant = database.prepare(`INSERT INTO product_variants
        (item_type_id,brand,commercial_name,variant_name,package_size,package_unit,barcode,preferred) VALUES(?,?,?,?,?,?,?,1)`)
        .run(item, v.brand || null, v.commercial_name || v.name, v.variant_name || null,
          v.package_size || null, v.package_unit || null, v.barcode || null).lastInsertRowid;
      if (stock > 0) {
        const batch = database.prepare(`INSERT INTO inventory_batches
          (product_variant_id,location_id,quantity,expiration_date,unit_price,currency) VALUES(?,?,?,?,?,?)`)
          .run(variant, location, stock, v.expiration_date || null, price, price == null ? null : currency).lastInsertRowid;
        database.prepare(`INSERT INTO inventory_movements
          (product_variant_id,batch_id,movement_type,quantity_delta,quantity_before,quantity_after,reason,user_id)
          VALUES(?,?,'initial_stock',?,0,?,'CSV import',?)`).run(variant,batch,stock,stock,userId);
      }
    }
    return { imported: items.length, errors };
  }).immediate();
}
