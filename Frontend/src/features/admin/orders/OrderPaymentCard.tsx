import { formatMoney } from "@/constants/commerce";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, type PaymentMethod, type PaymentStatus } from "@/constants/order-status";
import { formatAdminDate } from "@/features/admin/model/dates";
import { Badge, type BadgeTone } from "@/features/admin/ui/Badge";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import type { RefundRecord } from "@/lib/api/payments";
import type { OrderRecord } from "@/types/order";

import { RefundForm } from "./RefundForm";

const STATUS_TONES: Record<string, BadgeTone> = {
  paid: "success",
  partially_refunded: "info",
  refunded: "neutral",
  awaiting_payment: "warning",
  processing: "warning",
  canceled: "neutral",
  disputed: "danger",
  not_required: "neutral",
};

const REFUNDABLE = new Set(["paid", "partially_refunded", "disputed"]);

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
  const status = PAYMENT_STATUS_LABELS[order.paymentStatus as PaymentStatus] ?? order.paymentStatus;
  const reserved = refunds.filter((refund) => refund.status !== "failed").reduce((sum, refund) => sum + refund.amount, 0);
  const refundable = Math.max(0, Math.round((order.amountPaid - reserved) * 100) / 100);

  return (
    <section aria-labelledby="order-payment-heading" className="print:hidden">
      <Card>
        <CardHeader
          id="order-payment-heading"
          title="Payment"
          description={method}
          action={<Badge tone={STATUS_TONES[order.paymentStatus] ?? "neutral"}>{status}</Badge>}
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
          {order.paymentStatus === "disputed" ? (
            <p className="text-[13px] text-(--a-danger)">The customer disputed this charge. Respond in the Stripe Dashboard.</p>
          ) : null}
          {refunds.length > 0 ? (
            <ul className="flex flex-col gap-1.5 text-[13px]" aria-label="Refunds">
              {refunds.map((refund) => (
                <li key={refund.id} className="flex justify-between gap-3">
                  <span>
                    {formatAdminDate(refund.createdAt)} · {refund.status}
                    {refund.reason ? ` · ${refund.reason}` : ""}
                    {refund.error ? ` · ${refund.error}` : ""}
                  </span>
                  <span className="tabular-nums">{formatMoney(refund.amount, currency)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {canRefund && REFUNDABLE.has(order.paymentStatus) && refundable > 0 ? (
            <RefundForm orderId={order.id} maxAmount={refundable} currency={currency} />
          ) : null}
        </CardBody>
      </Card>
    </section>
  );
}
