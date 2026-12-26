import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CustomizationDetails } from "@/components/commerce/customization-details";
import { OrderTotals } from "@/components/commerce/order-totals";
import { CmsImage } from "@/components/media/cms-image";
import { ActionForm } from "@/components/ui/action-form";
import { DELIVERY_COUNTRY, formatCityLine } from "@/constants/address";
import { formatOrderDate, PAYMENT_STATUS_LABELS, type PaymentStatus } from "@/constants/order-status";
import { formatMoney } from "@/constants/storefront";
import { buyAgainAction } from "@/features/account/account-actions";
import { OrderProgress, OrderStatusBadge } from "@/features/account/order-parts";
import { requireCustomer } from "@/features/account/require-customer";
import { PrintButton } from "@/features/orders/print-button";
import { orderService } from "@/lib/api/orders";
import { AppError } from "@/lib/app-error";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

type Props = { params: Promise<{ orderNumber: string }> };

async function loadOrder(orderNumber: string) {
  try {
    return await orderService.getByOrderNumber(orderNumber);
  } catch (error) {
    if (error instanceof AppError && (error.statusCode === 404 || error.statusCode === 400)) {
      notFound();
    }
    throw error;
  }
}

export default async function AccountOrderPage({ params }: Props) {
  const orderNumber = decodeURIComponent((await params).orderNumber);
  await requireCustomer(`/account/orders/${encodeURIComponent(orderNumber)}`);
  const order = await loadOrder(orderNumber);
  const currency = order.currency;
  const payment =
    order.paymentMethod === "online"
      ? (PAYMENT_STATUS_LABELS[order.paymentStatus as PaymentStatus] ?? "Card payment")
      : "Cash on delivery";

  return (
    <div className="account-stack print-receipt">
      <Link href="/account/orders" className="account-link no-print">
        ← All orders
      </Link>
      <section className="account-card" aria-labelledby="order-heading">
        <div className="account-card-head">
          <div>
            <h2 id="order-heading" className="account-card-title">
              Order {order.orderNumber}
            </h2>
            <p className="account-order-meta">Placed {formatOrderDate(order.createdAt)}</p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>
        <OrderProgress status={order.status} />
        {order.trackingNumber ? (
          <p className="account-tracking">
            Tracking number:{" "}
            {order.trackingUrl ? (
              <a href={order.trackingUrl} target="_blank" rel="noreferrer" className="account-link">
                {order.trackingNumber}
              </a>
            ) : (
              <strong>{order.trackingNumber}</strong>
            )}
          </p>
        ) : null}
        {order.cancellationReason ? <p className="account-order-meta">Reason: {order.cancellationReason}</p> : null}
      </section>

      <section className="account-card" aria-labelledby="items-heading">
        <h2 id="items-heading" className="account-card-title">
          Items
        </h2>
        <ul className="account-bag-list">
          {order.items.map((item, index) => (
            <li key={`${item.productId}-${index}`} className="account-bag-item">
              <span className="account-bag-thumb">
                {item.imageUrl ? <CmsImage src={item.imageUrl} alt="" fill sizes="56px" className="object-cover" /> : null}
              </span>
              <span className="account-bag-main">
                <Link href={`/product/${item.productId}`} className="account-bag-title">
                  {item.name}
                </Link>
                <span className="account-order-meta">
                  Qty {item.quantity}
                  {item.size ? ` · ${item.size}` : ""}
                  {item.color ? ` · ${item.color}` : ""} · {formatMoney(item.price, currency)} each
                </span>
                <CustomizationDetails customization={item.customization} />
              </span>
              <span className="account-order-total">{formatMoney(item.price * item.quantity, currency)}</span>
            </li>
          ))}
        </ul>
        <OrderTotals
          subtotal={order.subtotal}
          discount={order.discountAmount}
          shippingFee={order.shippingFee}
          taxAmount={order.taxAmount}
          taxLabel={order.taxLabel}
          total={order.total}
          currency={currency}
        />
        <div className="account-bag-foot no-print">
          <ActionForm action={buyAgainAction} failure="We could not fill your bag. Check your connection and try again.">
            <input type="hidden" name="orderNumber" value={order.orderNumber} />
            <button type="submit" className="luxury-button-solid">
              Buy again
            </button>
          </ActionForm>
          <PrintButton />
        </div>
      </section>

      <section className="account-card account-details-grid" aria-label="Delivery and payment">
        <div>
          <h2 className="account-card-title">Delivery</h2>
          <p>{order.customer}</p>
          <p>{order.shipping.address}</p>
          {order.shipping.address2 ? <p>{order.shipping.address2}</p> : null}
          <p>{formatCityLine(order.shipping)}</p>
          <p>{DELIVERY_COUNTRY}</p>
          <p className="account-order-meta">{order.phone}</p>
        </div>
        <div>
          <h2 className="account-card-title">Payment</h2>
          <p>{payment}</p>
          {order.promoCode ? <p className="account-order-meta">Promo code {order.promoCode}</p> : null}
          {order.amountRefunded > 0 ? (
            <p className="account-order-meta">Refunded {formatMoney(order.amountRefunded, currency)}</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
