import { getTranslator } from "@/lib/locale";

type CategoryOption = { id: number; name: string; parentCategoryId: number | null };
export type LocationOption = { id: number; name: string };

/** Household groups with their smaller groups, for a category `<Select>`. */
export async function CategoryOptions({ categories }: { categories: CategoryOption[] }) {
  const { text } = await getTranslator();
  return categories.filter((category) => !category.parentCategoryId).map((parent) => (
    <optgroup key={parent.id} label={text(parent.name)}>
      <option value={parent.id}>{text(parent.name)}</option>
      {categories.filter((child) => child.parentCategoryId === parent.id).map((child) => (
        <option key={child.id} value={child.id}>
          {text(child.name)}
        </option>
      ))}
    </optgroup>
  ));
}

export async function LocationOptions({ locations }: { locations: LocationOption[] }) {
  const { text } = await getTranslator();
  return locations.map((location) => (
    <option key={location.id} value={location.id}>
      {text(location.name)}
    </option>
  ));
}
