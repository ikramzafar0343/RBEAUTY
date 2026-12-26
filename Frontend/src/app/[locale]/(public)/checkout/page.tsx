import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CustomizationDetails } from "@/components/commerce/customization-details";
import { OrderTotals } from "@/components/commerce/order-totals";
import { BackLink } from "@/components/ui/back-link";
import { PRODUCT_STATUS } from "@/constants/catalog";
import { calculateOrderTotals, getFreeShippingNote } from "@/constants/commerce";
import { SUPPORT_EMAIL } from "@/constants/site";
import { formatMoney } from "@/constants/storefront";
import { CheckoutForm } from "@/features/checkout/checkout-form";
import { accountApi } from "@/lib/api/account";
import { orderService } from "@/lib/api/orders";
import { paymentService } from "@/lib/api/payments";
import { createIdempotencyKey } from "@/lib/idempotency";
import { readOrderReceipt } from "@/lib/order-receipt-cookie";
import { resolveAndPruneCart } from "@/lib/resolve-cart";
import { pageMetadata } from "@/lib/seo/metadata";
import { getShopperUser } from "@/lib/session";

export const metadata: Metadata = pageMetadata({
  title: "Checkout",
  description: "Complete your order.",
  path: "/checkout",
  index: false,
});

/** Name, email and default address of a signed-in shopper; nothing for guests or if the lookup fails. */
async function checkoutPrefill() {
  const user = await getShopperUser();
  if (!user) {
    return undefined;
  }
  const addresses = await accountApi.listAddresses().catch(() => []);
  const saved = addresses.find((address) => address.isDefault) ?? addresses[0];
  return {
    fullName: saved?.fullName ?? user.name,
    email: user.email,
    ...(saved ? { phone: saved.phone, address: saved.address, city: saved.city, postalCode: saved.postalCode } : {}),
  };
}

/** Delivery details of the card order this browser just went back from, so they are not typed twice. */
async function returnedOrderDetails(orderNumber: string | string[] | undefined) {
  const receipt = typeof orderNumber === "string" ? await readOrderReceipt() : null;
  if (!receipt || receipt.orderNumber !== orderNumber) {
    return undefined;
  }
  const order = await orderService.lookupGuest(receipt.orderNumber, receipt.email).catch(() => null);
  if (order?.paymentStatus !== "canceled") {
    return undefined;
  }
  return {
    fullName: order.customer,
    email: order.email,
    phone: order.phone,
    ...order.shipping,
    ...(order.promoCode ? { promoCode: order.promoCode } : {}),
  };
}

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  const { order: returnedOrder } = await searchParams;
  const [{ items, products }, commerce, payments, saved, returned] = await Promise.all([
    resolveAndPruneCart(),
    orderService.getCommerceSettings(),
    paymentService.config(),
    checkoutPrefill(),
    returnedOrderDetails(returnedOrder),
  ]);
  if (items.length === 0) {
    redirect("/cart");
  }
  const lines = items
    .map((item) => {
      const product = products.get(item.productId);
      if (!product || product.status !== PRODUCT_STATUS.PUBLISHED) {
        return null;
      }
      const price = Number(product.effectivePrice ?? product.price ?? 0);
      return {
        title: String(product.title),
        quantity: item.quantity,
        size: item.size ?? null,
        customization: item.customization ?? null,
        lineTotal: price * item.quantity,
      };
    })
    .filter((line): line is NonNullable<typeof line> => line !== null);
  if (lines.length === 0) {
    redirect("/cart");
  }
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const totals = calculateOrderTotals(subtotal, commerce);

  return (
    <div className="checkout-page">
      <div className="mx-auto max-w-[1600px] px-6 md:px-20">
        <BackLink href="/cart" label="Back to bag" />
        <header className="section-intro checkout-intro">
          <span className="section-intro-eyebrow">Checkout</span>
          <h1 className="section-intro-title">Complete Your Order</h1>
          <p className="section-intro-description">
            Enter your delivery details, then choose how to pay
            {payments.cardEnabled && payments.codEnabled
              ? ": card now, or cash when your order arrives."
              : payments.cardEnabled
                ? " by card."
                : ": cash when your order arrives."}
          </p>
          {saved ? null : (
            <p className="checkout-signin-note">
              Have an account?{" "}
              <Link href="/account/login?next=/checkout" className="checkout-note-link">
                Sign in
              </Link>{" "}
              to fill in your details and keep this order in your history.
            </p>
          )}
        </header>
        <div className="checkout-layout">
          <CheckoutForm
            idempotencyKey={createIdempotencyKey()}
            methods={{ card: payments.cardEnabled, cod: payments.codEnabled }}
            prefill={returned ?? saved}
          />
          <aside className="checkout-summary">
            <p className="checkout-summary-title">Order Summary</p>
            <ul className="checkout-summary-items">
              {lines.map((line, index) => (
                <li key={`${line.title}-${index}`} className="checkout-summary-row checkout-summary-line">
                  <span>
                    <span className="checkout-summary-line-title">
                      {line.title} × {line.quantity}
                      {line.size ? ` · ${line.size}` : ""}
                    </span>
                    <CustomizationDetails customization={line.customization} />
                  </span>
                  <span>{formatMoney(line.lineTotal, commerce.currency)}</span>
                </li>
              ))}
            </ul>
            <OrderTotals
              subtotal={totals.subtotal}
              shippingFee={totals.shippingFee}
              taxAmount={totals.taxAmount}
              taxLabel={totals.taxLabel}
              total={totals.total}
              currency={commerce.currency}
            />
            <p className="checkout-note">{getFreeShippingNote(commerce)}</p>
            <p className="checkout-note">
              {payments.cardEnabled
                ? "Card payments are processed securely by Stripe in USD."
                : `Pay the courier in ${commerce.currency} when your order arrives. No card is charged online.`}
            </p>
            <p className="checkout-note">
              Questions before you place the order? Email{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="checkout-note-link">
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
