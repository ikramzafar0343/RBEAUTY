import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BagOverflowNote } from "@/components/commerce/bag-overflow-note";
import { CustomizationDetails } from "@/components/commerce/customization-details";
import { BackLink } from "@/components/ui/back-link";
import { calculateOrderTotals, getFreeShippingNote } from "@/constants/commerce";
import { SUPPORT_EMAIL } from "@/constants/site";
import { formatMoney } from "@/constants/storefront";
import { CheckoutForm, type CheckoutPrefill } from "@/features/checkout/checkout-form";
import { CheckoutPricingProvider, CheckoutTotals } from "@/features/checkout/checkout-pricing";
import { accountApi } from "@/lib/api/account";
import { orderService } from "@/lib/api/orders";
import { paymentService } from "@/lib/api/payments";
import { promoService } from "@/lib/api/promo";
import { createIdempotencyKey } from "@/lib/idempotency";
import { readOrderReceipt } from "@/lib/order-receipt-cookie";
import { resolveCart, type ResolvedCart } from "@/lib/resolve-cart";
import { pageMetadata } from "@/lib/seo/metadata";
import { getShopperUser } from "@/lib/session";

export const metadata: Metadata = pageMetadata({
  title: "Checkout",
  description: "Complete your order.",
  path: "/checkout",
  index: false,
});

/** Name, email and default address of a signed-in shopper; nothing for guests or if the lookup fails. */
async function checkoutPrefill(): Promise<CheckoutPrefill | undefined> {
  const user = await getShopperUser();
  if (!user) {
    return undefined;
  }
  const addresses = await accountApi.listAddresses().catch(() => []);
  const saved = addresses.find((address) => address.isDefault) ?? addresses[0];
  return {
    fullName: saved?.fullName ?? user.name,
    email: user.email,
    ...(saved
      ? {
          phone: saved.phone,
          address: saved.address,
          address2: saved.address2,
          city: saved.city,
          state: saved.state,
          postalCode: saved.postalCode,
        }
      : {}),
  };
}

/** Delivery details of the card order this browser just went back from, so they are not typed twice. */
async function returnedOrderDetails(orderNumber: string | string[] | undefined): Promise<CheckoutPrefill | undefined> {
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

/** The code of the order they came back from, if it still works; otherwise the form shows it unapplied. */
async function reusablePromo(cart: ResolvedCart, details: CheckoutPrefill | undefined) {
  if (!details?.promoCode || cart.items.length === 0) {
    return null;
  }
  return promoService
    .quote({
      promoCode: details.promoCode,
      items: cart.items.map(({ productId, quantity }) => ({ productId, quantity })),
      ...(details.email ? { email: details.email } : {}),
    })
    .catch(() => null);
}

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  const { order: returnedOrder } = await searchParams;
  const [cart, commerce, payments, saved, returned] = await Promise.all([
    resolveCart(),
    orderService.getCommerceSettings(),
    paymentService.config(),
    checkoutPrefill(),
    returnedOrderDetails(returnedOrder),
  ]);
  if (cart.items.length === 0) {
    // The bag explains what is no longer available.
    redirect("/cart");
  }
  const onSale = new Set(cart.items);
  const lines = cart.lines.map(({ item, product, problem }) => ({
    title: product?.title ?? "Item no longer sold",
    quantity: item.quantity,
    size: item.size ?? null,
    color: item.color ?? null,
    customization: item.customization ?? null,
    lineTotal: product && onSale.has(item) ? product.effectivePrice * item.quantity : 0,
    problem,
  }));
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const totals = calculateOrderTotals(subtotal, commerce);
  const initialPromo = await reusablePromo(cart, returned);
  const blocked = lines.some((line) => line.problem);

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
        <BagOverflowNote more={cart.more} lost={cart.lost} />
        <CheckoutPricingProvider base={totals} currency={commerce.currency} initialPromo={initialPromo}>
          <div className="checkout-layout">
            <CheckoutForm
              idempotencyKey={createIdempotencyKey()}
              methods={{ card: payments.cardEnabled, cod: payments.codEnabled }}
              prefill={returned ?? saved}
              blocked={blocked}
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
                        {line.color ? ` · ${line.color}` : ""}
                      </span>
                      <CustomizationDetails customization={line.customization} />
                      {line.problem ? <span className="cart-item-problem">{line.problem}</span> : null}
                    </span>
                    <span>{formatMoney(line.lineTotal, commerce.currency)}</span>
                  </li>
                ))}
              </ul>
              {blocked ? (
                <p className="checkout-summary-fix">
                  <Link href="/cart" className="checkout-note-link">
                    Edit your bag
                  </Link>
                </p>
              ) : null}
              <CheckoutTotals />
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
        </CheckoutPricingProvider>
      </div>
    </div>
  );
}
