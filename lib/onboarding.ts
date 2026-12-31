import type Database from "better-sqlite3";
import { createItem } from "./items.ts";
import type { trackingUnits } from "./units.ts";

export const ONBOARDING_GROUP_PRESETS = [
  { key: "personal_care", name: "Personal Care", categoryKey: "custom", icon: "spa" },
  { key: "pharmacy", name: "Pharmacy", categoryKey: "custom", icon: "medication" },
  { key: "pets", name: "Pets", categoryKey: "custom", icon: "pets" },
  { key: "paper_goods", name: "Paper Goods", categoryKey: "cleaning", icon: "receipt_long" },
  { key: "produce", name: "Fresh Produce", categoryKey: "food", icon: "nutrition" },
  { key: "frozen", name: "Frozen", categoryKey: "food", icon: "ac_unit" }
] as const;

export const ONBOARDING_LOCATION_PRESETS = [
  { key: "freezer", name: "Freezer", description: "Frozen foods and ice" },
  { key: "utility_room", name: "Utility Room", description: "Cleaning tools and extra supplies" },
  { key: "medicine_cabinet", name: "Medicine Cabinet", description: "First aid and everyday medicine" },
  { key: "under_sink", name: "Under Sink", description: "Everyday soaps and sprays" },
  { key: "garage", name: "Garage / Storage", description: "Bulk packs and backup supplies" }
] as const;

type StarterItem = {
  key: string;
  name: string;
  unit: typeof trackingUnits[number]["value"];
  quantity: number;
  targetQuantity: number;
  minimumQuantity: number;
  category: string;
  fallbackCategoryKey: "food" | "cleaning";
  location: string;
  fallbackLocation?: string;
};

export const ONBOARDING_STARTER_ITEMS: readonly StarterItem[] = [
  { key: "milk", name: "Milk", unit: "unit", quantity: 2, targetQuantity: 4, minimumQuantity: 2,
    category: "Dairy", fallbackCategoryKey: "food", location: "Refrigerator" },
  { key: "eggs", name: "Eggs", unit: "box", quantity: 1, targetQuantity: 2, minimumQuantity: 1,
    category: "Dairy", fallbackCategoryKey: "food", location: "Refrigerator" },
  { key: "rice", name: "Rice", unit: "package", quantity: 1, targetQuantity: 2, minimumQuantity: 1,
    category: "Pantry Staples", fallbackCategoryKey: "food", location: "Pantry" },
  { key: "pasta", name: "Pasta", unit: "package", quantity: 1, targetQuantity: 3, minimumQuantity: 1,
    category: "Pantry Staples", fallbackCategoryKey: "food", location: "Pantry" },
  { key: "coffee", name: "Coffee", unit: "package", quantity: 1, targetQuantity: 2, minimumQuantity: 1,
    category: "Beverages", fallbackCategoryKey: "food", location: "Pantry" },
  { key: "cooking_oil", name: "Cooking Oil", unit: "bottle", quantity: 1, targetQuantity: 2, minimumQuantity: 1,
    category: "Pantry Staples", fallbackCategoryKey: "food", location: "Pantry" },
  { key: "dish_soap", name: "Dish Soap", unit: "bottle", quantity: 1, targetQuantity: 2, minimumQuantity: 1,
    category: "Kitchen Cleaning", fallbackCategoryKey: "cleaning", location: "Under Sink", fallbackLocation: "Pantry" },
  { key: "laundry_detergent", name: "Laundry Detergent", unit: "bottle", quantity: 1, targetQuantity: 2, minimumQuantity: 1,
    category: "Laundry", fallbackCategoryKey: "cleaning", location: "Laundry Room" },
  { key: "toilet_paper", name: "Toilet Paper", unit: "package", quantity: 1, targetQuantity: 2, minimumQuantity: 1,
    category: "Bathroom Cleaning", fallbackCategoryKey: "cleaning", location: "Bathroom Cabinet" },
  { key: "paper_towels", name: "Paper Towels", unit: "roll", quantity: 2, targetQuantity: 4, minimumQuantity: 2,
    category: "Kitchen Cleaning", fallbackCategoryKey: "cleaning", location: "Pantry" },
  { key: "hand_soap", name: "Hand Soap", unit: "bottle", quantity: 1, targetQuantity: 2, minimumQuantity: 1,
    category: "Bathroom Cleaning", fallbackCategoryKey: "cleaning", location: "Bathroom Cabinet" },
  { key: "trash_bags", name: "Trash Bags", unit: "roll", quantity: 1, targetQuantity: 2, minimumQuantity: 1,
    category: "Kitchen Cleaning", fallbackCategoryKey: "cleaning", location: "Laundry Room" },
];

export function applyOnboardingGroupsAndLocations(
  database: Database.Database,
  { groupKeys, locationKeys }: { groupKeys: string[]; locationKeys: string[] }
) {
  return database.transaction(() => {
    let addedGroups = 0;
    let addedLocations = 0;
    for (const group of ONBOARDING_GROUP_PRESETS) {
      if (!groupKeys.includes(group.key)) continue;
      const existing = database.prepare(`SELECT id, parent_category_id FROM categories
        WHERE name = ? COLLATE NOCASE ORDER BY is_archived, id LIMIT 1`).get(group.name) as
        { id: number; parent_category_id: number | null } | undefined;
      if (existing) {
        const restored = database.prepare("UPDATE categories SET is_archived = 0 WHERE is_archived = 1 AND id IN (?, ?)")
          .run(existing.id, existing.parent_category_id);
        if (restored.changes) addedGroups++;
        continue;
      }
      const parent = group.categoryKey === "custom" ? null : database.prepare(`SELECT id FROM categories
        WHERE category_key = ? AND parent_category_id IS NULL ORDER BY is_archived, id LIMIT 1`).pluck().get(group.categoryKey);
      if (parent) database.prepare("UPDATE categories SET is_archived = 0 WHERE id = ? AND is_archived = 1").run(parent);
      // After the groups already there: the first one is the default choice for new items.
      database.prepare(`INSERT INTO categories (name, category_key, icon, parent_category_id, sort_order)
        VALUES (@name, @categoryKey, @icon, @parent, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories WHERE parent_category_id IS @parent))`)
        .run({ name: group.name, categoryKey: group.categoryKey, icon: group.icon, parent: parent ?? null });
      addedGroups++;
    }
    for (const location of ONBOARDING_LOCATION_PRESETS) {
      if (!locationKeys.includes(location.key)) continue;
      const existing = database.prepare(`SELECT id FROM storage_locations WHERE name = ? COLLATE NOCASE
        ORDER BY is_archived, id LIMIT 1`).pluck().get(location.name);
      if (existing) {
        addedLocations += database.prepare("UPDATE storage_locations SET is_archived = 0 WHERE id = ? AND is_archived = 1")
          .run(existing).changes;
      } else {
        database.prepare("INSERT INTO storage_locations (name, description) VALUES (?, ?)").run(location.name, location.description);
        addedLocations++;
      }
    }
    return { addedGroups, addedLocations };
  }).immediate();
}

export function applyStarterItems(
  database: Database.Database,
  { itemKeys, quantities, userId, translate = (name) => name }: {
    itemKeys: string[];
    quantities?: Record<string, number>;
    userId: number | null;
    /** Item names belong to the household, so they are saved in the language it reads. */
    translate?: (name: string) => string;
  }
) {
  return database.transaction(() => {
    const createdItemIds: number[] = [];
    const skippedKeys: string[] = [];
    const duplicate = database.prepare("SELECT 1 FROM item_types WHERE name = ? COLLATE NOCASE AND is_archived = 0");
    const category = database.prepare(`SELECT c.id FROM categories c
      LEFT JOIN categories parent ON parent.id = c.parent_category_id
      WHERE c.is_archived = 0 AND (c.parent_category_id IS NULL OR parent.is_archived = 0)
        AND (c.name = @name COLLATE NOCASE OR (c.parent_category_id IS NULL AND c.category_key = @key))
      ORDER BY (c.name = @name COLLATE NOCASE) DESC, c.id LIMIT 1`).pluck();
    const location = database.prepare(`SELECT id FROM storage_locations WHERE is_archived = 0
      AND name = ? COLLATE NOCASE ORDER BY id LIMIT 1`).pluck();
    for (const item of ONBOARDING_STARTER_ITEMS) {
      if (!itemKeys.includes(item.key)) continue;
      const categoryId = category.get({ name: item.category, key: item.fallbackCategoryKey }) as number | undefined;
      const name = translate(item.name);
      if (!categoryId || duplicate.get(item.name) || duplicate.get(name)) {
        skippedKeys.push(item.key);
        continue;
      }
      const defaultLocationId = (location.get(item.location) ?? location.get(item.fallbackLocation ?? null) ?? null) as number | null;
      const override = quantities?.[item.key];
      const quantity = override !== undefined && Number.isFinite(override) ? Math.max(0, Math.round(override)) : item.quantity;
      createdItemIds.push(createItem(database, {
        ...item, name, quantity, categoryId, defaultLocationId, commercialName: name, userId,
        notes: null, imagePath: null, brand: null, packageSize: null, packageUnit: null
      }));
    }
    return { createdItemIds, skippedKeys };
  }).immediate();
}
