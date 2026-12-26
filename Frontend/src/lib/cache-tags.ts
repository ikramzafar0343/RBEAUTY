/**
 * Cache policy for public reads (rules §10). Personalised data (cart, wishlist, session,
 * orders) is never cached; these tags cover only content identical for every visitor.
 *
 * | Tag          | Data                                   | Lifetime | Invalidated by                         |
 * |--------------|----------------------------------------|----------|----------------------------------------|
 * | storefront   | published CMS state (`GET /storefront`)| 300 s    | admin publish → `revalidateStorefront` |
 * | catalog      | product lists / details / by-sku       | 60 s     | admin product save → `revalidateStorefront` |
 * | product:<id> | one product's detail read              | 60 s     | admin save of that product             |
 * | payments     | enabled methods, for wording only       | 60 s     | admin payment settings → `revalidatePaymentMethods` |
 *
 * The 60 s catalog window bounds stale stock after customer orders (which the frontend is
 * not notified about); every add-to-bag and checkout re-reads stock uncached.
 */
export const CACHE_TAGS = {
  storefront: "storefront",
  catalog: "catalog",
  payments: "payments",
} as const;

export const CACHE_LIFETIME_SECONDS = {
  storefront: 300,
  catalog: 60,
  payments: 60,
} as const;

export function productCacheTag(productId: string): string {
  return `product:${productId}`;
}
