import type { SerializedProduct } from "@/types/product";

type SiteIdentity = {
  readonly name: string;
  readonly description: string;
  readonly siteUrl: string;
  readonly logoUrl: string;
};

export function organizationJsonLd({ name, siteUrl, logoUrl }: SiteIdentity): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    url: siteUrl,
    logo: logoUrl,
  };
}

export function websiteJsonLd({ name, description, siteUrl }: SiteIdentity): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    description,
    url: siteUrl,
  };
}

/** Product + Offer built only from fields visible on the product page. */
export function productJsonLd(
  product: SerializedProduct,
  options: { readonly url: string; readonly currency: string; readonly brand: string; readonly imageUrls: string[] },
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    sku: product.sku,
    description: product.description.intro || product.description.detail,
    image: options.imageUrls,
    brand: { "@type": "Brand", name: options.brand },
    offers: {
      "@type": "Offer",
      url: options.url,
      price: product.effectivePrice,
      priceCurrency: options.currency,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };
}
