import { describe, expect, test } from "bun:test";
import { statusFor, suggestedQuantity } from "../lib/stock";

describe("stock status", () => {
  test("recognizes empty stock before other thresholds", () => {
    expect(statusFor(0, 5, 2)).toBe("out_of_stock");
  });

  test("recognizes low stock at the minimum quantity", () => {
    expect(statusFor(2, 5, 2)).toBe("low");
  });

  test("recognizes stock below its target", () => {
    expect(statusFor(3, 5, null)).toBe("below_target");
  });

  test("recognizes stock without a configured target", () => {
    expect(statusFor(3, null, null)).toBe("not_configured");
  });

  test("recognizes adequate stock", () => {
    expect(statusFor(5, 5, 2)).toBe("adequate");
  });
});

describe("suggested restock quantity", () => {
  test("returns the gap to the target", () => {
    expect(suggestedQuantity(2, 5)).toBe(3);
  });

  test("never suggests a negative quantity", () => {
    expect(suggestedQuantity(8, 5)).toBe(0);
  });

  test("returns zero when no target is configured", () => {
    expect(suggestedQuantity(2, null)).toBe(0);
  });
});
