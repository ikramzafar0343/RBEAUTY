import type { Metadata } from "next";

import { HubPage } from "@/features/content/hub-page";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Gear Guide",
  description: "How to check blade, size and specification details before you order.",
  path: "/size-guide",
});

export default function Page() {
  return <HubPage slug="size-guide" />;
}
