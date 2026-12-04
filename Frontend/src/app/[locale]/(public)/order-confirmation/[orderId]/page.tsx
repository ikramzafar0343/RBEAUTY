import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { IconShield, IconTruck } from "@/components/icons/icons";
import { brandName } from "@/constants/brand";
import { formatSupportContactsLine, SUPPORT_CONTACTS, SUPPORT_EMAIL } from "@/constants/site";
import { OrderSummary } from "@/features/orders/order-summary";
import { orderService } from "@/lib/api/orders";
import { orderNumberSchema } from "@/lib/api/path";
import { AppError } from "@/lib/app-error";
import { readOrderReceipt } from "@/lib/order-receipt-cookie";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";
import type { OrderRecord } from "@/types/order";

export const metadata: Metadata = pageMetadata({
  title: "Order confirmed",
  description: "Your cash-on-delivery order is confirmed.",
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
    return await orderService.lookupGuest(receipt.orderNumber, receipt.email);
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
  const supportDisplay = formatSupportContactsLine();
  const whatsappHref = `https://wa.me/${SUPPORT_CONTACTS[0]!.digits}?text=${encodeURIComponent(
    `Assalam o Alaikum ${brandName}, I just placed order ${order.orderNumber}. Please confirm.`,
  )}`;
  return (
    <div className="order-confirmation-page">
      <div className="mx-auto max-w-[42rem] px-6 md:px-20">
        <header className="order-confirmation-hero">
          <span className="order-confirmation-eyebrow">Order Confirmed</span>
          <h1 className="order-confirmation-title">Thank You For Your Order</h1>
          <p className="order-confirmation-lead">
            We have your order for <span className="order-confirmation-email">{order.email}</span>
            {order.phone ? (
              <>
                {" "}
                and will reach you on <span className="order-confirmation-email">{order.phone}</span>
              </>
            ) : null}
            . Pay the courier in cash when it arrives.
          </p>
          <p className="order-confirmation-lead">
            A confirmation is sent to your WhatsApp and email when messaging is enabled. Need help? WhatsApp us on{" "}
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
        <div className="order-confirmation-assurance">
          <div className="order-confirmation-assurance-item">
            <IconTruck />
            <span>Delivery across Pakistan</span>
          </div>
          <div className="order-confirmation-assurance-item">
            <IconShield />
            <span>Cash on delivery</span>
          </div>
        </div>
        <div className="order-confirmation-actions no-print">
          <a href={whatsappHref} className="luxury-button-solid" target="_blank" rel="noreferrer">
            WhatsApp {brandName}
          </a>
          <Link href="/collections/all" className="luxury-button-outline">
            Continue Shopping
          </Link>
          <Link href="/orders/lookup" className="luxury-button-outline">
            Track later
          </Link>
        </div>
      </div>
    </div>
  );
}
