import type { Metadata } from "next";

import { getFreeShippingNote } from "@/constants/commerce";
import { SUPPORT_EMAIL } from "@/constants/site";
import { LegalPage } from "@/features/content/legal-page";
import { paymentService } from "@/lib/api/payments";
import { paymentSentence } from "@/lib/payment-text";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";

export const metadata: Metadata = pageMetadata({
  title: "Shipping & Delivery",
  description: "Delivery across the United States, delivery charges and how to pay.",
  path: "/shipping",
});

export default async function ShippingPage() {
  const [storefront, payments] = await Promise.all([getStorefront(), paymentService.config()]);
  return (
    <LegalPage
      eyebrow="Policies"
      title="Shipping & Delivery"
      lead="We deliver to all 50 states and Washington, DC."
    >
      <p>
        We deliver across the United States. Transit times vary by address and courier. You will receive an order
        reference after checkout so you can follow up with client care at{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="info-page-link">
          {SUPPORT_EMAIL}
        </a>
        {" "}
        or WhatsApp if needed.
      </p>
      <p>{getFreeShippingNote(storefront.commerce)}</p>
      <p>
        {paymentSentence(payments)}
        {payments.codEnabled ? " If you choose cash on delivery, please keep the order total ready when your parcel arrives." : null}
      </p>
    </LegalPage>
  );
}
