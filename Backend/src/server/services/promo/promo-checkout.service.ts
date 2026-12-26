import type { PoolClient } from "pg";

import { DISCOUNT_TYPES, PRODUCT_STATUS } from "@/constants/catalog";
import { calculateOrderTotalsMinor, currencyFractionDigits, formatMoney } from "@/constants/commerce";
import { decimalToMinor, majorToMinor, minorToMajor } from "@/constants/money";
import { calculatePromoDiscountMinor, type PromoRule, promoToday, promoWindowState } from "@/constants/promo";
import { AppError } from "@/lib/app-error";
import type { PromoQuoteInput } from "@/schemas/promo";
import { productQueries } from "@/server/database/repositories/product/product.queries";
import { promoRepository, type PromoRow } from "@/server/database/repositories/promo/promo.repository";
import { storefrontService } from "@/server/services/storefront/storefront.service";

export type CheckoutPromo = { readonly id: string; readonly code: string; readonly discountMinor: number };

export type PromoQuote = {
  readonly code: string;
  readonly currency: string;
  readonly subtotal: number;
  readonly discount: number;
  readonly shippingFee: number;
  readonly taxAmount: number;
  readonly taxLabel: string;
  readonly total: number;
};

function reject(message: string): AppError {
  return AppError.validation([{ field: "promoCode", message }]);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function ruleFor(row: PromoRow): PromoRule {
  return row.discount_type === DISCOUNT_TYPES.PERCENTAGE
    ? { kind: "percentage", percent: minorToMajor(decimalToMinor(row.amount)) }
    : { kind: "fixed", amountMinor: decimalToMinor(row.amount) };
}

function assertUsable(row: PromoRow, subtotalMinor: number, currency: string): void {
  const state = promoWindowState({ startsOn: row.starts_on, endsOn: row.ends_on }, promoToday());
  if (state !== "running") {
    throw reject(state === "ended" ? "This code has expired." : "This code can't be used yet.");
  }
  const minimum = decimalToMinor(row.min_subtotal);
  if (subtotalMinor < minimum) {
    throw reject(`This code applies from ${formatMoney(minorToMajor(minimum), currency)}`);
  }
}

async function assertUsesLeft(row: PromoRow, email: string | null, client?: PoolClient): Promise<void> {
  if (row.max_uses === null && row.max_uses_per_customer === null) {
    return;
  }
  const uses = await promoRepository.countUses(row.id, email, client);
  if (row.max_uses !== null && uses.total >= row.max_uses) {
    throw reject("This code has been used up.");
  }
  if (row.max_uses_per_customer !== null && uses.byCustomer >= row.max_uses_per_customer) {
    throw reject("You have already used this code the maximum number of times.");
  }
}

type PromoCheck = { code: string; email: string | null; subtotalMinor: number; currency: string };

/** With a `client` (checkout) the code's row stays locked until commit, so a last use is given out once. */
async function resolve(check: PromoCheck, client?: PoolClient): Promise<CheckoutPromo> {
  const row = await promoRepository.findActiveByCode(check.code, client, { forUpdate: Boolean(client) });
  if (!row) {
    throw reject("This code is not valid.");
  }
  assertUsable(row, check.subtotalMinor, check.currency);
  await assertUsesLeft(row, check.email, client);
  const discountMinor = calculatePromoDiscountMinor(check.subtotalMinor, ruleFor(row), currencyFractionDigits(check.currency));
  return { id: row.id, code: row.code, discountMinor };
}

export const promoCheckoutService = {
  /** Checks and prices a code on the checkout transaction. Record its use once the order row exists. */
  async resolveForCheckout(check: PromoCheck & { email: string }, client: PoolClient): Promise<CheckoutPromo> {
    return resolve({ ...check, email: normalizeEmail(check.email) }, client);
  },

  async recordUse(promo: CheckoutPromo, order: { id: string; email: string }, client: PoolClient): Promise<void> {
    await promoRepository.recordUse({ promoId: promo.id, orderId: order.id, email: normalizeEmail(order.email) }, client);
  },

  /** What the bag would cost with this code. Reads only; checkout checks and prices everything again. */
  async quote(input: PromoQuoteInput): Promise<PromoQuote> {
    const [{ commerce }, products] = await Promise.all([
      storefrontService.getLiveForCheckout(),
      productQueries.findByIds([...new Set(input.items.map((item) => item.productId))]),
    ]);
    const prices = new Map(
      products.filter((product) => product.status === PRODUCT_STATUS.PUBLISHED).map((product) => [product.id, majorToMinor(product.effectivePrice)]),
    );
    const subtotalMinor = input.items.reduce((sum, item) => sum + (prices.get(item.productId) ?? 0) * item.quantity, 0);
    const promo = await resolve({
      code: input.promoCode,
      email: input.email ? normalizeEmail(input.email) : null,
      subtotalMinor,
      currency: commerce.currency,
    });
    const totals = calculateOrderTotalsMinor(subtotalMinor, commerce, promo.discountMinor);
    return {
      code: promo.code,
      currency: commerce.currency,
      subtotal: minorToMajor(totals.subtotal),
      discount: minorToMajor(totals.discount),
      shippingFee: minorToMajor(totals.shippingFee),
      taxAmount: minorToMajor(totals.taxAmount),
      taxLabel: commerce.taxLabel,
      total: minorToMajor(totals.total),
    };
  },
};
