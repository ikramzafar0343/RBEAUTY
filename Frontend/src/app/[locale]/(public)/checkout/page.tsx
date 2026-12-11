import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CustomizationDetails } from "@/components/commerce/customization-details";
import { OrderTotals } from "@/components/commerce/order-totals";
import { PRODUCT_STATUS } from "@/constants/catalog";
import { calculateOrderTotals, getFreeShippingNote } from "@/constants/commerce";
import { SUPPORT_EMAIL } from "@/constants/site";
import { formatMoney } from "@/constants/storefront";
import { CheckoutForm } from "@/features/checkout/checkout-form";
import { orderService } from "@/lib/api/orders";
import { paymentService } from "@/lib/api/payments";
import { createIdempotencyKey } from "@/lib/idempotency";
import { resolveAndPruneCart } from "@/lib/resolve-cart";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Checkout",
  description: "Complete your order.",
  path: "/checkout",
  index: false,
});

export default async function CheckoutPage() {
  const [{ items, products }, commerce, payments] = await Promise.all([
    resolveAndPruneCart(),
    orderService.getCommerceSettings(),
    paymentService.config(),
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
        </header>
        <div className="checkout-layout">
          <CheckoutForm
            idempotencyKey={createIdempotencyKey()}
            methods={{ card: payments.cardEnabled, cod: payments.codEnabled }}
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
