import { PAYMENT_STATUS } from "@/constants/order-status";
import { AppError } from "@/lib/app-error";
import { logger } from "@/lib/logger";
import { withTransaction } from "@/server/database/query";
import { paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { webhookInboxRepository } from "@/server/database/repositories/payment/webhook-inbox.repository";
import type { StripePaymentIntent, StripeRefund } from "@/server/payments/stripe-client";
import { verifyStripeSignature } from "@/server/payments/stripe-signature";
import { applyPaymentIntent } from "@/server/services/payments/card-payment.service";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";
import { applyStripeRefund } from "@/server/services/payments/refund.service";
import { ERROR_CODES } from "@/types/api";

type StripeEvent = { id: string; type: string; data: { object: Record<string, unknown> } };

function asEvent(value: unknown): StripeEvent | null {
  const event = value as Partial<StripeEvent> | null;
  return event && typeof event.id === "string" && typeof event.type === "string" && typeof event.data?.object === "object"
    ? (event as StripeEvent)
    : null;
}

/**
 * Receives a Stripe webhook: signature on the raw bytes, then a durable inbox insert. Stripe gets
 * 200 only after that commit; redeliveries of the same event id are acknowledged without effect.
 */
export async function receiveStripeWebhook(rawBody: string, signature: string | undefined): Promise<{ received: boolean }> {
  const secret = await paymentSettingsService.webhookSecret();
  if (!secret) {
    throw new AppError("Stripe webhook is not configured", 503, ERROR_CODES.SERVICE_UNAVAILABLE);
  }
  if (!verifyStripeSignature({ rawBody, header: signature, secret })) {
    throw AppError.unauthenticated("Invalid Stripe signature");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw AppError.validation([{ field: "body", message: "Invalid JSON" }]);
  }
  const event = asEvent(parsed);
  if (!event) {
    throw AppError.validation([{ field: "body", message: "Not a Stripe event" }]);
  }
  const fresh = await webhookInboxRepository.accept(event.id, event.type, event);
  logger.info({ eventId: event.id, type: event.type, fresh }, "Stripe webhook accepted");
  return { received: true };
}

async function applyEvent(event: StripeEvent): Promise<void> {
  const object = event.data.object;
  if (event.type.startsWith("payment_intent.")) {
    await applyPaymentIntent(object as unknown as StripePaymentIntent);
    return;
  }
  if (event.type.startsWith("refund.")) {
    await applyStripeRefund(object as unknown as StripeRefund);
    return;
  }
  if (event.type === "charge.dispute.created") {
    const intentId = typeof object.payment_intent === "string" ? object.payment_intent : null;
    if (!intentId) {
      return;
    }
    await withTransaction(async (client) => {
      const attempt = await paymentRepository.findAttemptByIntent(intentId, client);
      if (attempt) {
        await paymentRepository.setOrderPaymentStatus(attempt.sales_order_id, { paymentStatus: PAYMENT_STATUS.DISPUTED }, client);
        logger.error({ orderId: attempt.sales_order_id, intentId }, "Card payment disputed (chargeback)");
      }
    });
  }
}

/** Worker: applies due inbox events; a failing event backs off without blocking the others. */
export async function processStripeInbox(limit = 20): Promise<{ processed: number; failed: number }> {
  let processed = 0;
  let failed = 0;
  await withTransaction(async (client) => {
    const rows = await webhookInboxRepository.claimDue(limit, client);
    for (const row of rows) {
      const event = asEvent(row.payload);
      try {
        if (event) {
          await applyEvent(event);
        }
        await webhookInboxRepository.markProcessed(row.event_id, client);
        processed += 1;
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : String(error);
        logger.error({ eventId: row.event_id, err: message }, "Stripe event failed; will retry");
        await webhookInboxRepository.markFailed(row.event_id, message, client);
      }
    }
  });
  return { processed, failed };
}
