import type { Metadata } from "next";

import { brandName } from "@/constants/brand";
import { DEFAULT_LOCALE } from "@/constants/site";

const BRAND_SUFFIX = new RegExp(`\\s*[|·–-]\\s*${brandName}\\s*$`, "i");

/** CMS titles sometimes already end in "| RBEAUTY"; the layout template adds it, so drop it here. */
export function withoutBrandSuffix(title: string): string {
  return title.replace(BRAND_SUFFIX, "").trim() || title;
}

type PageMetadataInput = {
  /** Page title without the brand — the root layout template appends `| RBEAUTY`. */
  readonly title: string;
  readonly description: string;
  /** Site path of the canonical URL, unprefixed (`/product/<id>`). Resolved against `metadataBase`. */
  readonly path: string;
  /** Set false for transactional pages (cart, checkout, confirmation) that must not be indexed. */
  readonly index?: boolean;
  readonly image?: string | undefined;
};

/** Unique title/description, canonical URL, hreflang alternates and social metadata for one page. */
export function pageMetadata({ title: rawTitle, description, path, index = true, image }: PageMetadataInput): Metadata {
  const title = withoutBrandSuffix(rawTitle);
  return {
    title,
    description,
    alternates: {
      canonical: path,
      languages: { [DEFAULT_LOCALE]: path, "x-default": path },
    },
    openGraph: {
      title,
      description,
      url: path,
      type: "website",
      ...(image ? { images: [{ url: image }] } : {}),
    },
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}
