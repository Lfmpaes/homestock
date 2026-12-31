import { cache } from "react";
import {
  Apple,
  Bath,
  Bone,
  Cookie,
  Croissant,
  CupSoda,
  Droplets,
  Flame,
  Milk,
  Package,
  Pill,
  ScrollText,
  ShowerHead,
  Snowflake,
  Sparkles,
  Utensils,
  WashingMachine,
  Wheat,
  type LucideIcon
} from "lucide-react";
import type { VesselShape } from "@/components/Vessel";
import { getCategories, type CategoryKey } from "@/lib/db";

export type CategoryLook = { Icon: LucideIcon; pigment: string; shape: VesselShape };

const pigments = ["beet", "paprika", "turmeric", "pistachio", "mint", "blueberry", "oat", "cocoa"];

/** Look of the built-in and sample groups, by the icon name stored with the group. */
const looks: Record<string, CategoryLook> = {
  kitchen: { Icon: Utensils, pigment: "paprika", shape: "jar" },
  local_drink: { Icon: CupSoda, pigment: "beet", shape: "bottle" },
  grocery: { Icon: Milk, pigment: "blueberry", shape: "carton" },
  shelves: { Icon: Wheat, pigment: "turmeric", shape: "jar" },
  nutrition: { Icon: Apple, pigment: "pistachio", shape: "crate" },
  ac_unit: { Icon: Snowflake, pigment: "mint", shape: "box" },
  cookie: { Icon: Cookie, pigment: "cocoa", shape: "jar" },
  breakfast_dining: { Icon: Croissant, pigment: "oat", shape: "pouch" },
  soup_kitchen: { Icon: Flame, pigment: "paprika", shape: "jar" },
  cleaning_services: { Icon: Sparkles, pigment: "mint", shape: "spray" },
  mop: { Icon: Sparkles, pigment: "mint", shape: "spray" },
  countertops: { Icon: Droplets, pigment: "pistachio", shape: "pump" },
  bathroom: { Icon: Bath, pigment: "blueberry", shape: "spray" },
  local_laundry_service: { Icon: WashingMachine, pigment: "beet", shape: "pump" },
  spa: { Icon: ShowerHead, pigment: "beet", shape: "pump" },
  shower: { Icon: ShowerHead, pigment: "beet", shape: "pump" },
  dentistry: { Icon: Droplets, pigment: "mint", shape: "pump" },
  receipt_long: { Icon: ScrollText, pigment: "oat", shape: "pouch" },
  pets: { Icon: Bone, pigment: "cocoa", shape: "pouch" },
  medication: { Icon: Pill, pigment: "paprika", shape: "pump" }
};

function fallbackLook(id: number, key: CategoryKey): CategoryLook {
  if (key === "food") return { Icon: Utensils, pigment: pigments[id % pigments.length], shape: "jar" };
  if (key === "cleaning") return { Icon: Sparkles, pigment: pigments[id % pigments.length], shape: "spray" };
  return { Icon: Package, pigment: pigments[id % pigments.length], shape: "tin" };
}

const activeCategories = cache(() => new Map(getCategories().map((category) => [category.id, category])));

/** Icon, color, and container of a household group. Groups the household added keep a steady color of their own. */
export function categoryLook(id: number, key: CategoryKey): CategoryLook {
  const icon = activeCategories().get(id)?.icon;
  return (icon && looks[icon]) || fallbackLook(id, key);
}

/** Look of a suggested group before it is added, by its icon name. */
export function iconLook(icon: string): CategoryLook {
  return looks[icon] ?? fallbackLook(0, "custom");
}

/** The tracking unit says more about the container than the group does, except for loose produce. */
const unitShapes: Record<string, VesselShape> = {
  bottle: "bottle",
  can: "tin",
  box: "box",
  container: "jar",
  package: "pouch"
};

export function vesselShape(look: CategoryLook, unit: string) {
  return look.shape === "crate" ? look.shape : unitShapes[unit] ?? look.shape;
}
