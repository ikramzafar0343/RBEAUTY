import type { Metadata } from "next";

import { HubPage } from "@/features/content/hub-page";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Craftsmanship",
  description: "How our pieces are made.",
  path: "/craftsmanship",
});

export default function Page() {
  return <HubPage slug="craftsmanship" />;
}
