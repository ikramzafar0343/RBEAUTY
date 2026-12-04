import { majorToMinor, minorToMajor, percentOfMinor } from "@/constants/money";

export const STORE_CURRENCIES = [
  { code: "PKR", label: "Pakistani Rupee", locale: "en-PK", fractionDigits: 0 },
  { code: "USD", label: "US Dollar", locale: "en-US", fractionDigits: 2 },
  { code: "CAD", label: "Canadian Dollar", locale: "en", fractionDigits: 2 },
  { code: "EUR", label: "Euro", locale: "en-IE", fractionDigits: 2 },
  { code: "GBP", label: "British Pound", locale: "en-GB", fractionDigits: 2 },
  { code: "AED", label: "UAE Dirham", locale: "en-AE", fractionDigits: 2 },
  { code: "AUD", label: "Australian Dollar", locale: "en-AU", fractionDigits: 2 },
] as const;

export type StoreCurrencyCode = (typeof STORE_CURRENCIES)[number]["code"];

const CURRENCY_BY_CODE = new Map(STORE_CURRENCIES.map((item) => [item.code, item]));

export const DEFAULT_COMMERCE_SETTINGS = {
  currency: "PKR",
  standardShippingFee: 250,
  freeShippingThreshold: 5000,
  freeShippingEnabled: true,
  taxEnabled: false,
  taxRate: 0,
  taxLabel: "Sales Tax",
} as const;

export type CommerceSettings = {
  readonly currency: string;
  readonly standardShippingFee: number;
  readonly freeShippingThreshold: number;
  readonly freeShippingEnabled: boolean;
  readonly taxEnabled: boolean;
  readonly taxRate: number;
  readonly taxLabel: string;
};

export function isSupportedCurrency(code: string): code is StoreCurrencyCode {
  return CURRENCY_BY_CODE.has(code.toUpperCase() as StoreCurrencyCode);
}

/** Normalize any string to a supported store currency (fallback PKR). */
export function normalizeCurrency(code: string | null | undefined): StoreCurrencyCode {
  const next = String(code ?? "")
    .trim()
    .toUpperCase();
  return isSupportedCurrency(next) ? next : DEFAULT_COMMERCE_SETTINGS.currency;
}

function currencyMeta(code: string): (typeof STORE_CURRENCIES)[number] {
  const meta = CURRENCY_BY_CODE.get(normalizeCurrency(code));
  if (!meta) {
    throw new RangeError(`Unsupported currency: ${code}`);
  }
  return meta;
}

/** Symbol only — e.g. `$`, `CA$`, `Rs`. */
export function currencySymbol(code: string): string {
  const meta = currencyMeta(code);
  const parts = new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency: meta.code,
    currencyDisplay: "symbol",
  }).formatToParts(0);
  return parts.find((part) => part.type === "currency")?.value ?? meta.code;
}

/** Admin select label: `USD — US Dollar ($)`. */
export function currencyOptionLabel(code: string): string {
  const meta = currencyMeta(code);
  return `${meta.code} — ${meta.label} (${currencySymbol(meta.code)})`;
}

/** Format an amount with the proper currency symbol for the store currency. */
export function formatMoney(amount: number, currency: string = DEFAULT_COMMERCE_SETTINGS.currency): string {
  const meta = currencyMeta(currency);
  const value = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency: meta.code,
    currencyDisplay: "symbol",
    minimumFractionDigits: meta.fractionDigits,
    maximumFractionDigits: meta.fractionDigits,
  }).format(value);
}

/** Loosely-typed settings from storage or a partial admin payload. */
export type CommerceSettingsInput = { readonly [K in keyof CommerceSettings]?: CommerceSettings[K] | undefined };

export function resolveCommerceSettings(settings: CommerceSettingsInput = {}): CommerceSettings {
  const currencyRaw = String(settings.currency ?? "").trim().toUpperCase();
  const fee = Number(settings.standardShippingFee);
  const threshold = Number(settings.freeShippingThreshold);
  // Migrate legacy US-store defaults (USD / $15 / $150) to Pakistan market PKR.
  const legacyUsDefaults =
    currencyRaw === "USD" &&
    (Number.isFinite(fee) ? fee : 15) === 15 &&
    (Number.isFinite(threshold) ? threshold : 150) === 150;

  if (legacyUsDefaults || !currencyRaw) {
    return { ...DEFAULT_COMMERCE_SETTINGS };
  }

  return {
    currency: normalizeCurrency(settings.currency ?? DEFAULT_COMMERCE_SETTINGS.currency),
    standardShippingFee: Number(
      settings.standardShippingFee ?? DEFAULT_COMMERCE_SETTINGS.standardShippingFee,
    ),
    freeShippingThreshold: Number(
      settings.freeShippingThreshold ?? DEFAULT_COMMERCE_SETTINGS.freeShippingThreshold,
    ),
    freeShippingEnabled:
      settings.freeShippingEnabled ?? DEFAULT_COMMERCE_SETTINGS.freeShippingEnabled,
    taxEnabled: settings.taxEnabled ?? DEFAULT_COMMERCE_SETTINGS.taxEnabled,
    taxRate: Number(settings.taxRate ?? DEFAULT_COMMERCE_SETTINGS.taxRate),
    taxLabel: (settings.taxLabel ?? DEFAULT_COMMERCE_SETTINGS.taxLabel).trim() || DEFAULT_COMMERCE_SETTINGS.taxLabel,
  };
}

export function currencyFractionDigits(code: string): number {
  return currencyMeta(code).fractionDigits;
}

export type OrderTotalsMinor = {
  readonly subtotal: number;
  readonly discount: number;
  readonly shippingFee: number;
  readonly taxAmount: number;
  readonly total: number;
};

/**
 * Authoritative order pricing in integer minor units (hundredths). Shipping and thresholds come
 * from settings; tax is rounded half-up to the store currency's precision.
 * Invariant: total = subtotal - discount + shippingFee + taxAmount (enforced again by a DB CHECK).
 */
export function calculateOrderTotalsMinor(
  subtotal: number,
  settings: CommerceSettings,
  discount = 0,
): OrderTotalsMinor {
  const commerce = resolveCommerceSettings(settings);
  const digits = currencyFractionDigits(commerce.currency);
  const appliedDiscount = Math.min(subtotal, Math.max(0, discount));
  const discounted = subtotal - appliedDiscount;
  const threshold = majorToMinor(commerce.freeShippingThreshold);
  const freeShipping = commerce.freeShippingEnabled && threshold > 0 && discounted >= threshold;
  const shippingFee = freeShipping ? 0 : majorToMinor(Math.max(0, commerce.standardShippingFee));
  const taxAmount =
    commerce.taxEnabled && commerce.taxRate > 0 ? percentOfMinor(discounted, commerce.taxRate, digits) : 0;
  return {
    subtotal,
    discount: appliedDiscount,
    shippingFee,
    taxAmount,
    total: discounted + shippingFee + taxAmount,
  };
}

export function calculateShippingFee(
  subtotal: number,
  settings: CommerceSettings = DEFAULT_COMMERCE_SETTINGS,
): number {
  return minorToMajor(calculateOrderTotalsMinor(majorToMinor(Math.max(0, subtotal)), settings).shippingFee);
}

export function getFreeShippingNote(settings: CommerceSettings = DEFAULT_COMMERCE_SETTINGS): string {
  const commerce = resolveCommerceSettings(settings);
  if (!commerce.freeShippingEnabled) {
    return "Standard delivery charges apply to all orders.";
  }
  return `Free delivery on orders above ${formatMoney(commerce.freeShippingThreshold, commerce.currency)}.`;
}

export function applyDiscount(subtotal: number, discount: number): number {
  return minorToMajor(Math.max(0, majorToMinor(Math.max(0, subtotal)) - majorToMinor(Math.max(0, discount))));
}

export function calculateTaxAmount(
  subtotal: number,
  settings: CommerceSettings = DEFAULT_COMMERCE_SETTINGS,
): number {
  return minorToMajor(calculateOrderTotalsMinor(majorToMinor(Math.max(0, subtotal)), settings).taxAmount);
}

/** Major-unit wrapper for UI previews; computes exactly in minor units. */
export function calculateOrderTotals(
  subtotal: number,
  settings: CommerceSettings = DEFAULT_COMMERCE_SETTINGS,
  discount = 0,
): {
  subtotal: number;
  discount: number;
  shippingFee: number;
  taxAmount: number;
  taxLabel: string;
  total: number;
} {
  const commerce = resolveCommerceSettings(settings);
  const totals = calculateOrderTotalsMinor(
    majorToMinor(Math.max(0, subtotal)),
    commerce,
    majorToMinor(Math.max(0, discount)),
  );
  return {
    subtotal: minorToMajor(totals.subtotal),
    discount: minorToMajor(totals.discount),
    shippingFee: minorToMajor(totals.shippingFee),
    taxAmount: minorToMajor(totals.taxAmount),
    taxLabel: commerce.taxLabel,
    total: minorToMajor(totals.total),
  };
}
