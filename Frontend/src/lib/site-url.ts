import "server-only";

import { z } from "zod";

const siteUrlSchema = z.url({ protocol: /^https?$/ });

/**
 * Canonical public origin from `APP_URL`. Required in every environment — there is no
 * localhost fallback, so a misconfigured production build fails instead of emitting
 * localhost canonicals, sitemap entries and robots rules.
 */
export function getSiteUrl(): URL {
  const parsed = siteUrlSchema.safeParse(process.env.APP_URL);
  if (!parsed.success) {
    throw new Error("APP_URL must be set to the site's absolute http(s) origin");
  }
  return new URL(parsed.data);
}

/** Absolute URL for a site path (`/product/x` → `https://host/product/x`). */
export function absoluteUrl(path: string): string {
  return new URL(path, getSiteUrl()).toString();
}
