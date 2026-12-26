import type { PoolClient } from "pg";

import { calculateOrderTotalsMinor, currencyFractionDigits, formatMoney } from "@/constants/commerce";
import { majorToMinor, minorToMajor } from "@/constants/money";
import { ORDER_STATUS, PAYMENT_METHODS, PAYMENT_STATUS } from "@/constants/order-status";
import { AppError } from "@/lib/app-error";
import { canonicalJson } from "@/lib/canonical-json";
import { sha256Hex } from "@/lib/crypto";
import { domainErrors } from "@/lib/domain-errors";
import type { CheckoutInput } from "@/schemas/order";
import { withTransaction } from "@/server/database/query";
import {
  IDEMPOTENCY_SCOPES,
  idempotencyRepository,
} from "@/server/database/repositories/idempotency/idempotency.repository";
import { orderRepository, type OrderWrite } from "@/server/database/repositories/order/order.repository";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { paymentSettingsRepository } from "@/server/database/repositories/payment/payment-settings.repository";
import { orderPlacedNotifications } from "@/server/notifications/order-notifications";
import { reserveLines } from "@/server/services/orders/order-lines";
import { generateOrderNumber } from "@/server/services/orders/order-number";
import { promoCheckoutService } from "@/server/services/promo/promo-checkout.service";
import { storefrontService } from "@/server/services/storefront/storefront.service";
import type { OrderRecord } from "@/types/order";

export type CheckoutResult = {
  readonly order: OrderRecord;
  /** true when the stored outcome of an earlier request with the same key was returned. */
  readonly replayed: boolean;
};

/** Ordinary-request retention (§9); the retention job deletes expired keys. */
const IDEMPOTENCY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ORDER_NUMBER_ATTEMPTS = 5;
const FINGERPRINT_VERSION = 1;

/**
 * Fingerprint of the validated command + acting account, so a key never replays across principals.
 * `expectedTotal` is a guard, not part of the order: a retry with a refreshed price is the same order.
 */
export function checkoutFingerprint({ expectedTotal: _expectedTotal, ...input }: CheckoutInput, accountId: string | null): string {
  return sha256Hex(canonicalJson({ v: FINGERPRINT_VERSION, accountId, input }));
}

/** Stripe refuses USD charges below $0.50. */
const MIN_CARD_TOTAL_MINOR = 50;

/** Unpaid card orders hold their stock this long before the reconcile job cancels them. */
export const CARD_PAYMENT_WINDOW_MS = 30 * 60 * 1000;

/** Holds the settings row, so a Stripe key change sees every card order placed before it. */
async function assertPaymentMethodAvailable(card: boolean, client: PoolClient): Promise<void> {
  const settings = await paymentSettingsRepository.get(client, { lock: "share" });
  if (card ? !settings.stripe_enabled : !settings.cod_enabled) {
    throw AppError.validation([
      {
        field: "paymentMethod",
        message: card ? "Card payment is not available right now." : "Cash on delivery is not available right now.",
      },
    ]);
  }
}

async function insertWithFreshNumber(write: Omit<OrderWrite, "orderNumber">, client: PoolClient): Promise<OrderRecord> {
  for (let attempt = 0; attempt < ORDER_NUMBER_ATTEMPTS; attempt += 1) {
    const created = await orderRepository.insert({ ...write, orderNumber: generateOrderNumber() }, client);
    if (created) {
      return created;
    }
  }
  throw new Error("Could not allocate a unique order number");
}

/**
 * COD checkout (database-only command, §10). Lock waits are bounded by the pool's session
 * lock_timeout (PG_LOCK_TIMEOUT_MS): a competing owner of the same key answers 409
 * IDEMPOTENCY_IN_PROGRESS, a contended product row 503. One transaction on one connection: idempotency
 * claim → live pricing settings → ordered stock reservation → promo → order insert → stored
 * receipt → outbox notifications. Replayed whole on 40001/40P01; nothing external happens inside.
 */
export async function checkout(input: CheckoutInput, accountId: string | null, idempotencyKey: string): Promise<CheckoutResult> {
  const requestHash = checkoutFingerprint(input, accountId);
  const scope = IDEMPOTENCY_SCOPES.ORDER_CREATE;
  return withTransaction(
    async (client) => {
      const claim = await idempotencyRepository.claim(
        { scope, key: idempotencyKey, requestHash, expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS) },
        client,
      );
      if (claim.kind === "existing") {
        if (claim.requestHash !== requestHash) {
          throw domainErrors.idempotencyKeyReused();
        }
        return { order: claim.responseBody as OrderRecord, replayed: true };
      }
      const card = input.paymentMethod === PAYMENT_METHODS.ONLINE;
      await assertPaymentMethodAvailable(card, client);
      const { commerce, supportPhone } = await storefrontService.getLiveForCheckout(client);
      const fractionDigits = currencyFractionDigits(commerce.currency);
      const lines = await reserveLines(input, fractionDigits, client);
      const promoCode = input.promoCode?.trim();
      const promo = promoCode
        ? await promoCheckoutService.resolveForCheckout(
            { code: promoCode, email: input.email, subtotalMinor: lines.subtotalMinor, currency: commerce.currency },
            client,
          )
        : null;
      const totals = calculateOrderTotalsMinor(lines.subtotalMinor, commerce, promo?.discountMinor ?? 0);
      if (input.expectedTotal !== undefined && majorToMinor(input.expectedTotal) !== totals.total) {
        throw domainErrors.priceChanged(formatMoney(minorToMajor(totals.total), commerce.currency));
      }
      if (card && totals.total < MIN_CARD_TOTAL_MINOR) {
        throw AppError.validation([{ field: "paymentMethod", message: "This total is too small to pay by card." }]);
      }
      const order = await insertWithFreshNumber(
        {
          accountId,
          customer: input.fullName,
          email: input.email.toLowerCase().trim(),
          phone: input.phone,
          address: input.address,
          address2: input.address2,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          paymentMethod: card ? PAYMENT_METHODS.ONLINE : PAYMENT_METHODS.COD,
          status: ORDER_STATUS.PENDING,
          paymentStatus: card ? PAYMENT_STATUS.AWAITING_PAYMENT : PAYMENT_STATUS.NOT_REQUIRED,
          items: lines.items,
          subtotalMinor: totals.subtotal,
          discountAmountMinor: totals.discount,
          shippingFeeMinor: totals.shippingFee,
          taxAmountMinor: totals.taxAmount,
          taxRate: commerce.taxEnabled ? commerce.taxRate : 0,
          taxLabel: commerce.taxLabel,
          currency: commerce.currency,
          totalMinor: totals.total,
          promoCode: promo?.code ?? null,
          notes: input.notes ?? null,
        },
        client,
      );
      if (promo) {
        await promoCheckoutService.recordUse(promo, order, client);
      }
      await idempotencyRepository.complete({ scope, key: idempotencyKey, responseBody: order }, client);
      if (card) {
        // Notifications for a card order go out once Stripe confirms the payment (webhook/reconcile).
        await paymentRepository.insertAttempt(
          { orderId: order.id, amountMinor: totals.total, currency: order.currency, expiresAt: new Date(Date.now() + CARD_PAYMENT_WINDOW_MS) },
          client,
        );
      } else {
        await outboxRepository.enqueue(orderPlacedNotifications(order, supportPhone), client);
      }
      return { order, replayed: false };
    },
    { retries: 2 },
  );
}
