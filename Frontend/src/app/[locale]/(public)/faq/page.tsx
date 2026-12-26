import type { Metadata } from "next";

import { HomeFaq } from "@/features/catalog/home-faq";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";

export const metadata: Metadata = pageMetadata({
  title: "FAQ",
  description: "Answers about products, delivery, payment and order tracking.",
  path: "/faq",
});

export default async function FaqPage() {
  const storefront = await getStorefront();
  return (
    <div className="bg-brand-bg">
      <HomeFaq content={storefront.content} standalone />
    </div>
  );
}
