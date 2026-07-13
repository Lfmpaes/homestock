export type StockStatus = "adequate" | "below_target" | "low" | "out_of_stock" | "not_configured";

export function statusFor(currentQuantity: number, targetQuantity: number | null, minimumQuantity: number | null): StockStatus {
  if (currentQuantity <= 0) return "out_of_stock";
  if (minimumQuantity !== null && currentQuantity <= minimumQuantity) return "low";
  if (targetQuantity === null) return "not_configured";
  if (currentQuantity < targetQuantity) return "below_target";
  return "adequate";
}

export function suggestedQuantity(currentQuantity: number, targetQuantity: number | null) {
  return Math.max((targetQuantity ?? 0) - currentQuantity, 0);
}
