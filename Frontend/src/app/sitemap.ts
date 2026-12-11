import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { toFrontendCategory } from "@/constants/catalog";
import { COLLECTION_HEROES } from "@/constants/site";
import { categoryService } from "@/lib/api/categories";
import { productService } from "@/lib/api/products";
import { absoluteUrl } from "@/lib/site-url";

const CONTENT_PATHS = [
  "/best-sellers",
  "/faq",
  "/size-guide",
  "/craftsmanship",
  "/about-us",
  "/contact",
  "/privacy",
  "/terms",
  "/shipping",
  "/returns",
];

const PAGE_SIZE = 100;
/** Hard stop so a misbehaving pagination contract can never loop forever (50 × 100 products). */
const MAX_PAGES = 50;

async function productEntries(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { products, pagination } = await productService.list({ limit: PAGE_SIZE, page, sort: "createdAt", order: "asc" });
    for (const product of products) {
      entries.push({
        url: absoluteUrl(`/product/${product.id}`),
        lastModified: new Date(product.updatedAt),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
    if (!pagination.hasNext) {
      break;
    }
  }
  return entries;
}

/**
 * Every published product, paginated through the public catalog API. A backend failure
 * fails the sitemap request (crawlers retry) instead of publishing a sitemap without products.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Built per request from the (tag-cached) catalog: the API is not reachable during `next build`.
  await connection();
  const home: MetadataRoute.Sitemap = [{ url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 }];
  const live = await categoryService.listActive();
  const collectionSlugs = new Set<string>([
    ...Object.keys(COLLECTION_HEROES),
    ...live.map((item) => toFrontendCategory(item.slug)),
  ]);
  const collections = [...collectionSlugs].map((slug) => ({
    url: absoluteUrl(`/collections/${slug}`),
    changeFrequency: "daily" as const,
    priority: 0.9,
  }));
  const content = CONTENT_PATHS.map((path) => ({
    url: absoluteUrl(path),
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));
  return [...home, ...collections, ...content, ...(await productEntries())];
}
