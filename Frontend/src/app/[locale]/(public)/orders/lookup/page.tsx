import type { Metadata } from "next";

import { LegalPage } from "@/features/content/legal-page";
import { OrderLookupForm } from "@/features/orders/order-lookup-form";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";

export const metadata: Metadata = pageMetadata({
  title: "Find your order",
  description: "Look up a guest order with your email and order number.",
  path: "/orders/lookup",
  index: false,
});

export default async function OrderLookupPage() {
  const storefront = await getStorefront();
  return (
    <LegalPage
      eyebrow="Orders"
      title="Find your order"
      lead="Guests can look up an order with the email used at checkout and the order number from your confirmation."
    >
      <OrderLookupForm currency={storefront.commerce.currency} />
    </LegalPage>
  );
}
