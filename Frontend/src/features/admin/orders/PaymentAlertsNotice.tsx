import { TriangleAlert } from "lucide-react";
import Link from "next/link";

import { formatMoney } from "@/constants/commerce";
import type { OrderSummary } from "@/lib/api/orders";

type Alert = OrderSummary["paymentAlerts"][number];

function alertText({ kind, amount, currency }: Alert): string {
  const money = formatMoney(amount, currency);
  switch (kind) {
    case "disputed":
      return `the customer disputed ${money} with their bank`;
    case "wrong_amount":
      return `Stripe received ${money}, which is not the order total`;
    case "cancelled_paid":
      return `cancelled, but ${money} was not refunded`;
  }
}

/** Orders whose card payment needs a decision. Renders nothing when there are none. */
export function PaymentAlertsNotice({ alerts }: { alerts: readonly Alert[] }) {
  if (alerts.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="payment-alerts-heading" className="mb-5 flex gap-3 rounded-[9px] bg-(--a-warning-soft) px-3.5 py-3 text-[13.5px]">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-(--a-warning)" />
      <div className="min-w-0">
        <h2 id="payment-alerts-heading" className="font-semibold">
          Payments that need your attention
        </h2>
        <ul className="mt-1 flex flex-col gap-1">
          {alerts.map((alert) => (
            <li key={`${alert.orderNumber}-${alert.kind}`}>
              <Link href={`/admin/orders/${encodeURIComponent(alert.orderNumber)}`} className="font-medium underline underline-offset-2">
                #{alert.orderNumber}
              </Link>
              : {alertText(alert)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
