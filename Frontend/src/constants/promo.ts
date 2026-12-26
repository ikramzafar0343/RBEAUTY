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

/** Promo start and end dates are whole days in this zone, wherever the server or admin is. */
export const PROMO_TIME_ZONE = "America/New_York";

/** Today's date (YYYY-MM-DD) for promo validity. */
export function promoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: PROMO_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export type PromoWindow = { readonly startsOn: string | null; readonly endsOn: string | null };

export function promoWindowState(window: PromoWindow, today: string): "scheduled" | "running" | "ended" {
  if (window.startsOn && today < window.startsOn) {
    return "scheduled";
  }
  return window.endsOn && today > window.endsOn ? "ended" : "running";
}
