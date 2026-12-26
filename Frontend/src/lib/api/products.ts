import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";

import { apiRequest, publicApiRead } from "@/lib/api/client";
import { pathSegment, productIdSchema, toQuery } from "@/lib/api/path";
import { productArraySchema, type ProductList, productListSchema, productSchema } from "@/lib/api/schemas";
import { CACHE_LIFETIME_SECONDS, CACHE_TAGS, productCacheTag } from "@/lib/cache-tags";
import type { SerializedProduct } from "@/types/product";

export type ProductListQuery = {
  page?: number | undefined;
  limit?: number | undefined;
  cursor?: string | undefined;
  category?: string | undefined;
  search?: string | undefined;
  sort?: string | undefined;
  order?: "asc" | "desc" | undefined;
  bestSeller?: boolean | undefined;
  status?: string | undefined;
  /** Price range after the product discount, in major units. */
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
  stockStatus?: "in-stock" | "out-of-stock" | "low-stock" | undefined;
};

const catalogCache = { tags: [CACHE_TAGS.catalog], revalidate: CACHE_LIFETIME_SECONDS.catalog };

const readPublicList = unstable_cache(
  async (query: string): Promise<ProductList> => publicApiRead(`/products${query}`, productListSchema),
  ["catalog-list"],
  catalogCache,
);

const readPublicBySkus = unstable_cache(
  async (skus: string[]): Promise<SerializedProduct[]> =>
    publicApiRead("/products/by-skus", productArraySchema, { skus }),
  ["catalog-by-skus"],
  catalogCache,
);

function readPublicDetails(id: string): Promise<SerializedProduct> {
  const segment = pathSegment(id, productIdSchema);
  return unstable_cache(async () => publicApiRead(`/products/${segment}`, productSchema), ["catalog-product", id], {
    tags: [CACHE_TAGS.catalog, productCacheTag(id)],
    revalidate: CACHE_LIFETIME_SECONDS.catalog,
  })();
}

/** Free-form searches and price ranges would fill the shared cache with one-off entries. */
function isSharedListing(query: ProductListQuery): boolean {
  const published = query.status === undefined || query.status === "published";
  return published && !query.search && query.minPrice === undefined && query.maxPrice === undefined;
}

const deletedSchema = z.object({ id: z.string(), deleted: z.boolean() });

export const productService = {
  /** Plain published listings are cached and shared; searches, price filters and admin reads are not. */
  list: async (query: ProductListQuery = {}): Promise<ProductList> =>
    isSharedListing(query)
      ? readPublicList(toQuery({ ...query, status: undefined }))
      : apiRequest("GET", `/products${toQuery(query)}`, { schema: productListSchema }),
  details: async (id: string) => readPublicDetails(id),
  getAdmin: async (id: string) =>
    apiRequest("GET", `/admin/products/${pathSegment(id, productIdSchema)}`, { schema: productSchema }),
  searchStorefront: async (query: string, limit = 8) =>
    apiRequest("GET", `/products/suggest${toQuery({ q: query, limit })}`, { schema: productArraySchema }),
  /** Fresh read (stock + status) for carts and mutations; never cached. */
  getByIds: async (ids: string[]): Promise<SerializedProduct[]> =>
    ids.length ? apiRequest("POST", "/products/by-ids", { schema: productArraySchema, body: { ids } }) : [],
  getBySkus: async (skus: string[]): Promise<SerializedProduct[]> => (skus.length ? readPublicBySkus(skus) : []),
  create: async (payload: Record<string, unknown>) =>
    apiRequest("POST", "/products", { schema: productSchema, body: payload }),
  update: async (id: string, payload: Record<string, unknown>) =>
    apiRequest("PATCH", `/products/${pathSegment(id, productIdSchema)}`, { schema: productSchema, body: payload }),
  remove: async (id: string) =>
    apiRequest("DELETE", `/products/${pathSegment(id, productIdSchema)}`, { schema: deletedSchema }),
};
