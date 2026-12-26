import { formatMoney } from "@/constants/commerce";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/constants/order-status";
import { formatAdminDate } from "@/features/admin/model/dates";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { PaymentStatusBadge } from "@/features/admin/ui/StatusBadge";
import type { RefundRecord } from "@/lib/api/payments";
import type { OrderRecord } from "@/types/order";

import { RefundForm } from "./RefundForm";

const REFUNDABLE = new Set(["paid", "partially_refunded", "disputed"]);

/** Card money that is neither refunded nor being refunded. */
export function refundableAmount(order: OrderRecord, refunds: readonly RefundRecord[]): number {
  const reserved = refunds.filter((refund) => refund.status !== "failed").reduce((sum, refund) => sum + refund.amount, 0);
  return Math.max(0, Math.round((order.amountPaid - reserved) * 100) / 100);
}

function refundStateText(refund: RefundRecord): string {
  if (refund.status === "failed") {
    return `Failed, nothing was refunded: ${refund.error ?? "no reason given"}`;
  }
  if (refund.status === "pending") {
    return refund.error ? `Not confirmed yet, check it in Stripe: ${refund.error}` : "Waiting for Stripe";
  }
  return "Refunded";
}

/** Payment method, Stripe status, amounts, refunds history and (with permission) the refund form. */
export function OrderPaymentCard({
  order,
  currency,
  refunds,
  canRefund,
}: {
  order: OrderRecord;
  currency: string;
  refunds: readonly RefundRecord[];
  canRefund: boolean;
}) {
  const method = PAYMENT_METHOD_LABELS[order.paymentMethod as PaymentMethod] ?? order.paymentMethod;
  const refundable = refundableAmount(order, refunds);

  return (
    <section aria-labelledby="order-payment-heading" className="print:hidden">
      <Card>
        <CardHeader
          id="order-payment-heading"
          title="Payment"
          description={method}
          action={<PaymentStatusBadge order={order} />}
        />
        <CardBody className="flex flex-col gap-4">
          {order.paymentMethod === "online" ? (
            <dl className="grid grid-cols-2 gap-y-1.5 text-[13px]">
              <dt className="text-(--a-fg-2)">Paid</dt>
              <dd className="text-right tabular-nums">{formatMoney(order.amountPaid, currency)}</dd>
              <dt className="text-(--a-fg-2)">Refunded</dt>
              <dd className="text-right tabular-nums">{formatMoney(order.amountRefunded, currency)}</dd>
            </dl>
          ) : null}
          {refunds.length > 0 ? (
            <ul className="flex flex-col gap-1.5 text-[13px]" aria-label="Refunds">
              {refunds.map((refund) => (
                <li key={refund.id} className="flex justify-between gap-3">
                  <span>
                    {formatAdminDate(refund.createdAt)} · {refundStateText(refund)}
                    {refund.reason ? ` · ${refund.reason}` : ""}
                  </span>
                  <span className="tabular-nums">{formatMoney(refund.amount, currency)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {canRefund && REFUNDABLE.has(order.paymentStatus) && refundable > 0 ? (
            <RefundForm key={refundable} orderId={order.id} maxAmount={refundable} currency={currency} />
          ) : null}
        </CardBody>
      </Card>
    </section>
  );
}
