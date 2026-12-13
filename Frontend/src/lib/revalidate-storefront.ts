import "server-only";

import { updateTag } from "next/cache";

import { CACHE_TAGS, productCacheTag } from "@/lib/cache-tags";

/**
 * Expire cached public storefront/catalog reads after an admin write so the next request
 * reads fresh data (read-your-own-writes). Server Actions only — `updateTag` throws elsewhere.
 * Call after a successful publish, product create/update/delete, or stock change.
 */
/**
 * Expire cached product reads after stock changed outside the product editor: an order was
 * placed (stock reserved), or an admin cancelled or deleted one (stock released).
 */
export function revalidateCatalog(): void {
  updateTag(CACHE_TAGS.catalog);
}

export function revalidateStorefront(productId?: string): void {
  updateTag(CACHE_TAGS.storefront);
  updateTag(CACHE_TAGS.catalog);
  if (productId) {
    updateTag(productCacheTag(productId));
  }
}
