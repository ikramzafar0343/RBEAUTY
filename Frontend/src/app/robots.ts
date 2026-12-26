import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/checkout", "/cart", "/search", "/wishlist", "/order-confirmation", "/account", "/reset-password", "/bff/"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
