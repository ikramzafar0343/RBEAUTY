import type { Metadata } from "next";

import { brandName } from "@/constants/brand";
import { SUPPORT_EMAIL } from "@/constants/site";
import { LegalPage } from "@/features/content/legal-page";
import { paymentService } from "@/lib/api/payments";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description: "What personal data we collect to fulfil orders, and how to ask about it.",
  path: "/privacy",
});

export default async function PrivacyPage() {
  const { cardEnabled } = await paymentService.displayOptions();
  return (
    <LegalPage
      eyebrow="Policies"
      title="Privacy Policy"
      lead={`${brandName} collects only what we need to fulfil orders and answer your questions.`}
    >
      <p>
        When you shop or write to us we may store your name, email, phone, delivery address, and order history. We use
        this to process and deliver your orders, prevent fraud, and respond to client care.
      </p>
      {cardEnabled ? (
        <p>
          Card payments are processed by Stripe. You enter your card details in Stripe&apos;s secure form, and we do not
          receive or store your full card number. Stripe handles this information under its{" "}
          <a href="https://stripe.com/privacy" className="info-page-link" target="_blank" rel="noreferrer">
            privacy policy
          </a>
          .
        </p>
      ) : null}
      <p>
        Session, bag, and wishlist cookies stay on your device so the storefront can remember your visit. We do not sell
        personal data. Access is limited to the people who operate this shop.
      </p>
      <p>
        To ask what we hold, or to request a correction, email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="info-page-link">
          {SUPPORT_EMAIL}
        </a>
        .
      </p>
    </LegalPage>
  );
}
