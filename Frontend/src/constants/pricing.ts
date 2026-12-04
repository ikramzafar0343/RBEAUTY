import { DISCOUNT_TYPES } from "@/constants/catalog";
import { minorToMajor, percentOfMinor, roundMinor } from "@/constants/money";

/**
 * Unit price after the product's own discount, in minor units, rounded half-up to the currency
 * precision. `discountMinor` is the stored numeric(12,2) discount: a percentage for
 * "percentage" products, an amount for "fixed" ones.
 */
export function effectivePriceMinor(
  priceMinor: number,
  discountMinor: number,
  discountType: string,
  fractionDigits: number,
): number {
  if (discountMinor <= 0) {
    return roundMinor(priceMinor, fractionDigits);
  }
  const off =
    discountType === DISCOUNT_TYPES.FIXED
      ? discountMinor
      : percentOfMinor(priceMinor, Math.min(100, minorToMajor(discountMinor)), fractionDigits);
  return roundMinor(Math.max(0, priceMinor - off), fractionDigits);
}
