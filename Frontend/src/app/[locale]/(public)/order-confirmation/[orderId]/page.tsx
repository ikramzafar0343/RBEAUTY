import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { IconShield, IconTruck } from "@/components/icons/icons";
import { brandName } from "@/constants/brand";
import { formatSupportPhoneDisplay, SUPPORT_EMAIL, supportWhatsAppUrlFromPhone } from "@/constants/site";
import { ReturnItemsButton } from "@/features/checkout/return-items-button";
import { OrderSummary } from "@/features/orders/order-summary";
import { PaymentStatusPoller } from "@/features/orders/payment-status-poller";
import { orderService } from "@/lib/api/orders";
import { orderNumberSchema } from "@/lib/api/path";
import { paymentService } from "@/lib/api/payments";
import { AppError } from "@/lib/app-error";
import { readCart } from "@/lib/cart-cookie";
import { sameCartLine } from "@/lib/cart-line";
import { readOrderReceipt } from "@/lib/order-receipt-cookie";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";
import type { OrderRecord } from "@/types/order";

export const metadata: Metadata = pageMetadata({
  title: "Your order",
  description: "The status of your order.",
  path: "/order-confirmation",
  index: false,
});

/**
 * The receipt cookie written at checkout proves this browser placed the order. Without it (or for
 * another order number) the page is a genuine 404; upstream failures go to the error boundary.
 */
async function loadReceiptOrder(orderNumber: string): Promise<OrderRecord | null> {
  const receipt = await readOrderReceipt();
  if (!receipt || receipt.orderNumber !== orderNumber.toUpperCase()) {
    return null;
  }
  try {
    const order = await orderService.lookupGuest(receipt.orderNumber, receipt.email);
    if (order.paymentMethod === "online" && (order.paymentStatus === "awaiting_payment" || order.paymentStatus === "processing")) {
      // Asks Stripe directly (covers a webhook that has not arrived yet), then re-reads the order.
      // If Stripe is slow, the page shows "confirming" and the poller asks again.
      try {
        await paymentService.cardSession(receipt.orderNumber, receipt.email);
      } catch (error) {
        if (!(error instanceof AppError && error.statusCode >= 500)) {
          throw error;
        }
        return order;
      }
      return await orderService.lookupGuest(receipt.orderNumber, receipt.email);
    }
    return order;
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      return null;
    }
    throw error;
  }
}

export default async function OrderConfirmationPage({ params }: { params: Promise<{ orderId: string }> }) {
  const orderNumber = orderNumberSchema.safeParse((await params).orderId);
  if (!orderNumber.success) {
    notFound();
  }
  const order = await loadReceiptOrder(orderNumber.data);
  if (!order) {
    notFound();
  }

  const storefront = await getStorefront();
  const card = order.paymentMethod === "online";
  const paid = order.paymentStatus === "paid";
  const cancelled = order.paymentStatus === "canceled";
  const bag = cancelled ? (await readCart()).items : [];
  const itemsInBag = cancelled && order.items.every((item) => bag.some((line) => sameCartLine(line, item)));
  const pending = order.paymentStatus === "awaiting_payment" || order.paymentStatus === "processing";
  const supportDisplay = formatSupportPhoneDisplay(storefront.content.supportPhone);
  const whatsappHref = supportWhatsAppUrlFromPhone(
    storefront.content.supportPhone,
    cancelled
      ? `Hello ${brandName}, I have a question about my cancelled order ${order.orderNumber}.`
      : `Hello ${brandName}, I just placed order ${order.orderNumber}. Please confirm.`,
  );
  return (
    <div className="order-confirmation-page">
      <div className="mx-auto max-w-[42rem] px-6 md:px-20">
        <header className="order-confirmation-hero">
          <span className="order-confirmation-eyebrow">{cancelled ? "Order Cancelled" : card && !paid ? "Order Received" : "Order Confirmed"}</span>
          <h1 className="order-confirmation-title">{cancelled ? "Your Order Was Cancelled" : "Thank You For Your Order"}</h1>
          {cancelled ? (
            <p className="order-confirmation-lead">
              The card payment was not completed and nothing was charged.
              {itemsInBag ? " Your items are waiting in your bag." : null}
            </p>
          ) : (
            <p className="order-confirmation-lead">
              We have your order for <span className="order-confirmation-email">{order.email}</span>
              {order.phone ? (
                <>
                  {" "}
                  and will reach you on <span className="order-confirmation-email">{order.phone}</span>
                </>
              ) : null}
              .{" "}
              {card
                ? paid
                  ? "Your card payment is confirmed."
                  : null
                : "Pay the courier in cash when it arrives."}
            </p>
          )}
          {card && pending ? (
            <>
              <PaymentStatusPoller />
              {order.paymentStatus === "awaiting_payment" ? (
                <p className="order-confirmation-lead">
                  Payment not finished?{" "}
                  <Link href={`/checkout/pay/${encodeURIComponent(order.orderNumber)}`} className="order-confirmation-email">
                    Return to card payment
                  </Link>
                </p>
              ) : null}
            </>
          ) : null}
          <p className="order-confirmation-lead">
            {cancelled ? null : "A confirmation is sent to your WhatsApp and email when messaging is enabled. "}Need help? WhatsApp us on{" "}
            <a href={whatsappHref} className="order-confirmation-email" target="_blank" rel="noreferrer">
              {supportDisplay}
            </a>
            {" "}
            or email{" "}
            <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Order ${order.orderNumber}`)}`} className="order-confirmation-email">
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </header>
        <div className="order-confirmation-card">
          <p className="order-confirmation-fallback-label">Order Reference</p>
          <p className="order-confirmation-fallback-id">{order.orderNumber}</p>
          <OrderSummary order={order} currency={order.currency || storefront.commerce.currency} />
        </div>
        {cancelled ? null : (
          <div className="order-confirmation-assurance">
            <div className="order-confirmation-assurance-item">
              <IconTruck />
              <span>Tracked delivery</span>
            </div>
            <div className="order-confirmation-assurance-item">
              <IconShield />
              <span>{card ? "Secure card payment" : "Cash on delivery"}</span>
            </div>
          </div>
        )}
        <div className="order-confirmation-actions no-print">
          {itemsInBag ? (
            <Link href="/cart" className="luxury-button-solid">
              Go to your bag
            </Link>
          ) : cancelled ? (
            <ReturnItemsButton orderNumber={order.orderNumber} />
          ) : null}
          {cancelled ? null : (
            <a href={whatsappHref} className="luxury-button-solid" target="_blank" rel="noreferrer">
              WhatsApp {brandName}
            </a>
          )}
          <Link href="/collections/all" className="luxury-button-outline">
            Continue Shopping
          </Link>
          {cancelled ? null : (
            <Link href="/orders/lookup" className="luxury-button-outline">
              Track later
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
