export const trackingUnits = [
  { value: "unit", label: "Unit" },
  { value: "package", label: "Package" },
  { value: "box", label: "Box" },
  { value: "bottle", label: "Bottle" },
  { value: "container", label: "Container" },
  { value: "can", label: "Can" },
  { value: "kg", label: "Kilogram" },
  { value: "g", label: "Gram" },
  { value: "l", label: "Liter" },
  { value: "ml", label: "Milliliter" },
  { value: "roll", label: "Roll" },
  { value: "pair", label: "Pair" },
  { value: "other", label: "Other" }
] as const;

const trackingUnitValues = new Set<string>(trackingUnits.map((unit) => unit.value));

export function isTrackingUnit(value: string) {
  return trackingUnitValues.has(value);
}

