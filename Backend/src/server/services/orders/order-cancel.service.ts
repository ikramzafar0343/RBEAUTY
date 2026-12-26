import { randomUUID } from "node:crypto";

import type { PoolClient } from "pg";

import { formatMoney } from "@/constants/commerce";
import { majorToMinor } from "@/constants/money";
import { heldPayment, isPaymentOpen, ORDER_STATUS, ORDER_STATUS_TRANSITIONS, type OrderStatus, PAYMENT_STATUS } from "@/constants/order-status";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import { withTransaction } from "@/server/database/query";
import type { AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { orderRepository } from "@/server/database/repositories/order/order.repository";
import { refundRepository, type RefundRow } from "@/server/database/repositories/payment/refund.repository";
import { withProviderAnswer } from "@/server/payments/provider-answer";
import { finishAdminCancellation, recordCancellation, recordCancelRequest } from "@/server/services/orders/admin-cancellation";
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

/** Cancelling again never starts a refund: say so while money is held that no refund has reserved. */
async function assertNoRefundWanted(order: OrderRecord, refund: boolean | undefined, client?: PoolClient): Promise<void> {
  if (refund && majorToMinor(order.amountPaid) > (await refundRepository.reservedMinor(order.id, client))) {
    throw AppError.conflict("Already cancelled; refund it below.");
  }
}

/** Closes an unpaid card payment at Stripe first. Returns the order when that already cancelled it. */
async function closePaymentFirst(actor: AuditActor, order: OrderRecord): Promise<OrderRecord | null> {
  await recordCancelRequest(actor, order);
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
      await assertNoRefundWanted(order, options.refund);
      await withTransaction((client) => finishAdminCancellation(id, client), { retries: 2 });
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
          await assertNoRefundWanted(locked, options.refund, client);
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
        await recordCancellation(actor, orderAuditSummary(locked), updated, client);
        return { order: updated, refund };
      },
      { retries: 2 },
    );
    if (!result.refund || !secretKey) {
      return { ...result.order, refund: null };
    }
    const refund = await refundService.dispatch(result.refund, result.order, secretKey, { notifyOwner: true });
    return { ...((await orderQueries.findById(id)) ?? result.order), refund: toRefundView(refund) };
  },
};
