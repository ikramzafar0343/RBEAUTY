import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { type Locale, LOCALES } from "@/constants/site";

/**
 * Single-locale segment. Public URLs are unprefixed: `proxy.ts` rewrites them to `/en/...`.
 * Prefixed `/en/...` is still served (canonical metadata stays unprefixed). We do not
 * 308-strip the prefix in proxy — that loops under Docker/`next start` rewrite re-dispatch.
 * Adding a locale means adding it to `LOCALES` and to the hreflang map in `lib/seo/metadata`.
 */
export function generateStaticParams(): Array<{ locale: Locale }> {
  return LOCALES.map((locale) => ({ locale }));
}

function isLocale(value: string): value is Locale {
  return LOCALES.some((locale) => locale === value);
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  return children;
}
