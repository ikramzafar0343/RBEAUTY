import type { Metadata } from "next";

import { LegalPage } from "@/features/content/legal-page";
import { TermsAndConditionsCopy } from "@/features/content/rbeauty-policies";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Terms & Conditions",
  description: "The terms that govern purchases from our online store.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Policies"
      title="Terms & Conditions"
      lead="These Terms & Conditions govern your access to rbeautyusa.com and any purchases made through our online store."
    >
      <TermsAndConditionsCopy />
    </LegalPage>
  );
}
