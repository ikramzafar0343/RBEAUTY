import { randomUUID } from "node:crypto";

import { formatMoney } from "@/constants/commerce";
import { minorToMajor } from "@/constants/money";
import { heldPayment, isPaymentOpen, ORDER_STATUS, ORDER_STATUS_TRANSITIONS, type OrderStatus, PAYMENT_STATUS } from "@/constants/order-status";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { orderRepository } from "@/server/database/repositories/order/order.repository";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import type { RefundRow } from "@/server/database/repositories/payment/refund.repository";
import { orderStatusEmail } from "@/server/notifications/order-status-emails";
import { withProviderAnswer } from "@/server/payments/provider-answer";
import { orderAuditSummary, releaseOrderStock, STOCK_HELD_STATUSES } from "@/server/services/orders/order.service";
import { closeOpenPayment } from "@/server/services/payments/card-payment.service";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";
import { refundService, type RefundView, toRefundView } from "@/server/services/payments/refund.service";
import type { OrderRecord } from "@/types/order";

/** `refund` is the refund started with the cancellation; its status says whether Stripe made it. */
export type CancelledOrder = OrderRecord & { readonly refund: RefundView | null };

function assertCancellable(order: OrderRecord): void {
  const current = order.status as OrderStatus;
  if (!ORDER_STATUS_TRANSITIONS[current].includes(ORDER_STATUS.CANCELLED)) {
    throw domainErrors.invalidTransition(current, ORDER_STATUS.CANCELLED);
  }
}

/** Closes an unpaid card payment at Stripe first. Returns the order when that already cancelled it. */
async function closePaymentFirst(actor: AuditActor, order: OrderRecord): Promise<OrderRecord | null> {
  const latest = await withProviderAnswer(() => closeOpenPayment(order));
  if (latest.paymentStatus === PAYMENT_STATUS.PROCESSING) {
    throw AppError.conflict("The customer's payment is being processed right now, so the order was not cancelled. Check again in a few minutes.");
  }
  if (latest.paymentStatus !== PAYMENT_STATUS.CANCELED && !isPaymentOpen(latest)) {
    throw AppError.conflict(`The customer has just paid ${formatMoney(latest.amountPaid, latest.currency)}, so the order was kept. Reload to see it, then cancel it with a refund if you still want to.`);
  }
  if (isPaymentOpen(latest)) {
    throw AppError.conflict("Stripe received a different amount for this order. Refund that payment in the Stripe Dashboard; the order is then cancelled automatically.");
  }
  if (latest.status !== ORDER_STATUS.CANCELLED) {
    return null;
  }
  await withTransaction(async (client) => {
    await adminAuditRepository.record(
      { actor, action: "order.status_changed", entityType: "order", entityId: order.id, before: orderAuditSummary(order), after: orderAuditSummary(latest) },
      client,
    );
    await outboxRepository.enqueue(orderStatusEmail(latest, ORDER_STATUS.CANCELLED), client);
  });
  return latest;
}

export const orderCancelService = {
  /**
   * Admin cancellation. An open card payment is closed at Stripe before anything changes here; a paid
   * order needs an explicit choice. The cancellation, the stock and the reserved refund commit
   * together, then Stripe is asked for the refund (a missing answer is settled by the worker).
   */
  async cancel(actor: AuditActor, id: string, options: { refund?: boolean | undefined } = {}): Promise<CancelledOrder> {
    const order = await orderQueries.findById(id);
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    if (order.status === ORDER_STATUS.CANCELLED) {
      return { ...order, refund: null };
    }
    assertCancellable(order);
    if (isPaymentOpen(order)) {
      const closed = await closePaymentFirst(actor, order);
      if (closed) {
        return { ...closed, refund: null };
      }
    }
    const secretKey = options.refund ? await paymentSettingsService.secretKey() : null;
    const result = await withTransaction(
      async (client): Promise<{ order: OrderRecord; refund: RefundRow | null }> => {
        const locked = await orderQueries.findById(id, client, { forUpdate: true });
        if (!locked) {
          throw AppError.notFound("Order not found");
        }
        if (locked.status === ORDER_STATUS.CANCELLED) {
          return { order: locked, refund: null };
        }
        assertCancellable(locked);
        const held = heldPayment(locked);
        if (isPaymentOpen(locked) || (held > 0 && options.refund === undefined)) {
          throw AppError.conflict(`This order holds a card payment of ${formatMoney(held, locked.currency)}. Reload and choose whether to refund it.`);
        }
        if (STOCK_HELD_STATUSES.includes(locked.status)) {
          await releaseOrderStock(locked, client);
        }
        const refund =
          options.refund && held > 0
            ? await refundService.reserve({ actor, order: locked, amountMinor: "rest", reason: "Order cancelled", requestKey: randomUUID() }, client)
            : null;
        const updated = await orderRepository.updateStatus(id, ORDER_STATUS.CANCELLED, new Date(), client);
        await adminAuditRepository.record(
          { actor, action: "order.status_changed", entityType: "order", entityId: id, before: orderAuditSummary(locked), after: orderAuditSummary(updated) },
          client,
        );
        await outboxRepository.enqueue(
          orderStatusEmail(updated, ORDER_STATUS.CANCELLED, refund ? minorToMajor(Number(refund.amount_minor)) : 0),
          client,
        );
        return { order: updated, refund };
      },
      { retries: 2 },
    );
    if (!result.refund || !secretKey) {
      return { ...result.order, refund: null };
    }
    const refund = await refundService.dispatch(result.refund, result.order, secretKey);
    return { ...((await orderQueries.findById(id)) ?? result.order), refund: toRefundView(refund) };
  },
};
