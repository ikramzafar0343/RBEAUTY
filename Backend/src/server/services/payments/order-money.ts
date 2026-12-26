import type { PoolClient } from "pg";

import { majorToMinor } from "@/constants/money";
import { isPaymentOpen, ORDER_STATUS, PAYMENT_STATUS } from "@/constants/order-status";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { orderRepository } from "@/server/database/repositories/order/order.repository";
import { disputeRepository } from "@/server/database/repositories/payment/dispute.repository";
import { paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { refundRepository } from "@/server/database/repositories/payment/refund.repository";
import { finishAdminCancellation } from "@/server/services/orders/admin-cancellation";
import { releaseOrderStock } from "@/server/services/orders/order.service";

/**
 * Cancels an unpaid card order and returns its stock (stock is held only while pending/processing). When
 * an admin asked for it, the email and audit row are written here too, whoever brought Stripe's answer.
 */
export async function cancelUnpaidOrder(orderId: string, client: PoolClient): Promise<void> {
  const order = await orderQueries.findById(orderId, client, { forUpdate: true });
  if (!order || !isPaymentOpen(order)) {
    return;
  }
  if (order.status === ORDER_STATUS.PENDING || order.status === ORDER_STATUS.PROCESSING) {
    await releaseOrderStock(order, client);
    await orderRepository.updateStatus(order.id, ORDER_STATUS.CANCELLED, new Date(), client);
  }
  await paymentRepository.setOrderPaymentStatus(order.id, { paymentStatus: PAYMENT_STATUS.CANCELED }, client);
  await finishAdminCancellation(order.id, client);
}

/**
 * Recomputes an order's refunded amount and payment status from its refunds and disputes, so events
 * may arrive in any order. Call it with the order row locked, after every change to those rows.
 */
export async function settleOrderMoney(orderId: string, client: PoolClient): Promise<void> {
  const order = await orderQueries.findById(orderId, client, { forUpdate: true });
  if (!order) {
    return;
  }
  const paid = majorToMinor(order.amountPaid);
  const refunded = await refundRepository.succeededMinor(orderId, client);
  if (paid === 0) {
    // A payment of the wrong amount is never booked as paid; once it is all returned the order ends.
    const attempt = await paymentRepository.findAttemptByOrder(orderId, client);
    if (attempt?.mismatch_received_minor && refunded >= Number(attempt.mismatch_received_minor)) {
      await cancelUnpaidOrder(orderId, client);
    }
    return;
  }
  const disputes = await disputeRepository.countByOrder(orderId, client);
  // Orders disputed before disputes were stored have no row; their status stays until one closes.
  const disputed = disputes.open > 0 || (disputes.total === 0 && order.paymentStatus === PAYMENT_STATUS.DISPUTED);
  const settled =
    refunded === 0 ? PAYMENT_STATUS.PAID : refunded >= paid ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PARTIALLY_REFUNDED;
  await paymentRepository.setOrderPaymentStatus(
    orderId,
    { paymentStatus: disputed ? PAYMENT_STATUS.DISPUTED : settled, amountRefundedMinor: Math.min(refunded, paid) },
    client,
  );
}
