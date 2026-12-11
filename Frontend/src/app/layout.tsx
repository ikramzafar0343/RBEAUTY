import "./globals.css";
import "@/styles/home.css";
import "@/styles/product-highlights.css";
import "@/styles/glow-stats.css";
import "@/styles/features.css";
import "@/styles/home-testimonials.css";
import "@/styles/home-faq.css";
import "@/styles/footer.css";
import "@/styles/storefront.css";
import "@/styles/home-design.css";
import "@/styles/performance.css";

import type { Metadata } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { brandDescription, brandName } from "@/constants/brand";
import { DEFAULT_LOCALE } from "@/constants/site";
import { CookieBanner } from "@/features/consent/cookie-banner";
import { ThemeStyle } from "@/features/theme/theme-style";
import { JsonLd } from "@/lib/seo/json-ld";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/structured-data";
import { absoluteUrl, getSiteUrl } from "@/lib/site-url";
import { getStorefront } from "@/lib/storefront";

/**
 * Brand typeface: Nourd (WOFF2 subsets, ~14 KB per weight) for display, headings, nav,
 * body and UI. Only the weights the stylesheets use are shipped; see src/fonts/nourd/README.md.
 */
const nourd = localFont({
  src: [
    { path: "../fonts/nourd/nourd_light.woff2", weight: "300", style: "normal" },
    { path: "../fonts/nourd/nourd_regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/nourd/nourd_medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/nourd/nourd_semi_bold.woff2", weight: "600", style: "normal" },
    { path: "../fonts/nourd/nourd_bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-nourd",
  display: "swap",
  preload: true,
  fallback: ["Outfit", "Urbanist", "system-ui", "sans-serif"],
  adjustFontFallback: "Arial",
});

export function generateMetadata(): Metadata {
  return {
    metadataBase: getSiteUrl(),
    title: {
      default: brandName,
      template: `%s | ${brandName}`,
    },
    description: brandDescription,
    applicationName: brandName,
    openGraph: { siteName: brandName, locale: "en_PK", type: "website" },
    formatDetection: { telephone: false, address: false, email: false },
    icons: {
      icon: [
        { url: "/favicon.svg?v=4", type: "image/svg+xml" },
        { url: "/favicon-32.png?v=4", sizes: "32x32", type: "image/png" },
        { url: "/favicon-16.png?v=4", sizes: "16x16", type: "image/png" },
        { url: "/favicon.ico?v=4" },
      ],
      apple: [{ url: "/apple-touch-icon.png?v=4", sizes: "180x180", type: "image/png" }],
      shortcut: ["/favicon.ico?v=4"],
    },
    manifest: "/site.webmanifest",
  };
}

function siteIdentity() {
  return {
    name: brandName,
    description: brandDescription,
    siteUrl: absoluteUrl("/"),
    logoUrl: absoluteUrl("/apple-touch-icon.png"),
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page renders the live CMS theme and content, so render per request (the storefront
  // read itself stays in the tagged data cache). This also keeps `next build` from calling the
  // API, which is not running while a deploy image is being built.
  await connection();
  const storefront = await getStorefront();
  return (
    <html lang={DEFAULT_LOCALE} data-scroll-behavior="smooth" className={nourd.variable}>
      <body className={`${nourd.className} min-h-screen bg-brand-bg antialiased`}>
        <ThemeStyle theme={storefront.theme} cardGlow={storefront.content.cardGlow} />
        <JsonLd data={organizationJsonLd(siteIdentity())} />
        <JsonLd data={websiteJsonLd(siteIdentity())} />
        {children}
        <CookieBanner />
      </body>
    </html>
  );
}
