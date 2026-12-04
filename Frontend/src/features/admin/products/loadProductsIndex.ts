import "server-only";

import { PRODUCT_STATUS, type ProductStatus } from "@/constants/catalog";
import { productService } from "@/lib/api/products";
import type { Pagination } from "@/types/api";
import type { SerializedProduct } from "@/types/product";

import { isLowStock } from "./model/stock";

export const PRODUCT_TABS = ["all", "published", "draft", "archived", "low"] as const;
export type ProductTab = (typeof PRODUCT_TABS)[number];

export const PRODUCT_SORTS = {
  newest: { label: "Newest", sort: "createdAt", order: "desc" },
  oldest: { label: "Oldest", sort: "createdAt", order: "asc" },
  "title-asc": { label: "Title A–Z", sort: "title", order: "asc" },
  "price-asc": { label: "Price, low to high", sort: "price", order: "asc" },
  "price-desc": { label: "Price, high to low", sort: "price", order: "desc" },
  "stock-asc": { label: "Stock, low to high", sort: "stock", order: "asc" },
} as const;
export type ProductSortKey = keyof typeof PRODUCT_SORTS;

/** The API has no low-stock filter: scan this many products (lowest stock first) and filter here. */
const LOW_STOCK_SCAN = 100;
const PAGE_SIZE = 25;

export type ProductsIndex = {
  products: SerializedProduct[];
  pagination: Pagination | null;
  counts: Record<Exclude<ProductTab, "low">, number>;
  lowStockCapped: boolean;
};

async function countByStatus(status: ProductStatus | "all"): Promise<number> {
  const result = await productService.list({ status, limit: 1 });
  return result.pagination.total ?? result.products.length;
}

export async function loadProductsIndex(input: {
  tab: ProductTab;
  search: string;
  sort: ProductSortKey;
  page: number;
}): Promise<ProductsIndex> {
  const countsPromise = Promise.all([
    countByStatus("all"),
    countByStatus(PRODUCT_STATUS.PUBLISHED),
    countByStatus(PRODUCT_STATUS.DRAFT),
    countByStatus(PRODUCT_STATUS.ARCHIVED),
  ]);
  const search = input.search || undefined;
  if (input.tab === "low") {
    const [scan, [all, published, draft, archived]] = await Promise.all([
      productService.list({ status: "all", search, sort: "stock", order: "asc", limit: LOW_STOCK_SCAN }),
      countsPromise,
    ]);
    const low = scan.products.filter((product) => product.status !== PRODUCT_STATUS.ARCHIVED && isLowStock(product));
    return {
      products: low,
      pagination: null,
      counts: { all, published, draft, archived },
      lowStockCapped: (scan.pagination.total ?? scan.products.length) > LOW_STOCK_SCAN,
    };
  }
  const { sort, order } = PRODUCT_SORTS[input.sort];
  const [page, [all, published, draft, archived]] = await Promise.all([
    productService.list({ status: input.tab, search, sort, order, page: input.page, limit: PAGE_SIZE }),
    countsPromise,
  ]);
  return {
    products: page.products,
    pagination: page.pagination,
    counts: { all, published, draft, archived },
    lowStockCapped: false,
  };
}
