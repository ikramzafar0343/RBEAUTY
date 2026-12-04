import type { Metadata } from "next";

import { LegalPage } from "@/features/content/legal-page";
import { ReturnRefundPolicyCopy } from "@/features/content/rbeauty-policies";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Return & Refund Policy",
  description: "Eligible products may be returned within 30 days of the date you receive your order.",
  path: "/returns",
});

export default function ReturnsPage() {
  return (
    <LegalPage
      eyebrow="Policies"
      title="Return & Refund Policy"
      lead="Eligible products may be returned within 30 days of the date you receive your order."
    >
      <ReturnRefundPolicyCopy />
    </LegalPage>
  );
}
