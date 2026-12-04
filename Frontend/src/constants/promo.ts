import { percentOfMinor } from "@/constants/money";

export type PromoRule =
  | { readonly kind: "percentage"; readonly percent: number }
  | { readonly kind: "fixed"; readonly amountMinor: number };

/**
 * Promo discount in minor units. Percentages round half-up to the currency precision; the
 * discount never exceeds the subtotal.
 */
export function calculatePromoDiscountMinor(subtotalMinor: number, rule: PromoRule, fractionDigits: number): number {
  const subtotal = Math.max(0, subtotalMinor);
  const discount =
    rule.kind === "percentage"
      ? percentOfMinor(subtotal, Math.min(100, Math.max(0, rule.percent)), fractionDigits)
      : Math.max(0, rule.amountMinor);
  return Math.min(subtotal, discount);
}
