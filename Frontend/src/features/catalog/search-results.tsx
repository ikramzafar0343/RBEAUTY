import { redirect } from "next/navigation";

import { CatalogEmptyState } from "@/features/catalog/catalog-empty-state";
import { CollectionSortNav, resolveSort } from "@/features/catalog/collection-sort";
import { ListingFilters, ListingPager, productCountLabel } from "@/features/catalog/listing-controls";
import { toCatalogProduct } from "@/features/catalog/map-product";
import { ProductGrid } from "@/features/catalog/product-grid";
import { productService } from "@/lib/api/products";
import { hasListingFilters, lastPageHref, type ListingState } from "@/lib/listing-query";
import { getStorefront } from "@/lib/storefront";
import { readWishlist } from "@/lib/wishlist-cookie";

const BASE_PATH = "/search";
const PAGE_SIZE = 24;

async function Results({ state, query, page }: { state: ListingState; query: string; page: number }) {
  const sort = resolveSort(state.sort);
  const [result, wishlist, storefront] = await Promise.all([
    productService.list({
      search: query,
      page,
      limit: PAGE_SIZE,
      sort: sort.sort,
      order: sort.order,
      minPrice: state.min,
      maxPrice: state.max,
      stockStatus: state.stock ? "in-stock" : undefined,
    }),
    readWishlist(),
    getStorefront(),
  ]);
  const { total, totalPages } = result.pagination;
  const pages = totalPages ?? 1;
  const lastPage = lastPageHref(BASE_PATH, state, page, pages);
  if (lastPage) {
    redirect(lastPage);
  }
  if (result.products.length === 0 && !hasListingFilters(state)) {
    return (
      <CatalogEmptyState
        eyebrow="No results"
        title={`Nothing found for “${query}”`}
        copy="Check the spelling, try a shorter word, or browse the full shop."
        primaryHref="/collections/all"
        primaryLabel="Shop All"
        secondaryHref="/contact"
        secondaryLabel="Ask Us"
      />
    );
  }
  return (
    <>
      <div className="collection-toolbar">
        <div className="collection-toolbar-meta">
          <p className="collection-toolbar-count" role="status">
            {productCountLabel(total ?? result.products.length, page, pages)} for “{query}”
          </p>
        </div>
        <CollectionSortNav basePath={BASE_PATH} state={state} />
        <ListingFilters basePath={BASE_PATH} state={state} />
      </div>
      {result.products.length > 0 ? (
        <ProductGrid
          products={result.products.map((item) => toCatalogProduct(item, { hotSkus: storefront.content.bestSellerSkus }))}
          wishlistIds={wishlist.ids}
          currency={storefront.commerce.currency}
          tileColors={storefront.content.productCardColors}
        />
      ) : (
        <p className="listing-no-match">No products match these filters. Change or clear them to see more.</p>
      )}
      <ListingPager basePath={BASE_PATH} state={state} page={page} totalPages={pages} />
    </>
  );
}

/** Full product search: own form, true total, sort, filters and pages. */
export function SearchResults({ state, page }: { state: ListingState; page: number }) {
  const query = state.q ?? "";
  return (
    <div className="search-page">
      <header className="search-page-head">
        <h1 className="search-page-title">Search</h1>
        <form action={BASE_PATH} role="search" className="search-page-form">
          <input
            key={query}
            name="q"
            type="search"
            defaultValue={query}
            required
            minLength={2}
            maxLength={80}
            aria-label="Search products"
            placeholder="Search products"
            className="auth-input"
          />
          <button type="submit" className="luxury-button-solid">
            Search
          </button>
        </form>
      </header>
      {query.length >= 2 ? (
        <Results state={state} query={query} page={page} />
      ) : (
        <p className="listing-no-match">Type at least 2 characters to search by product name or SKU.</p>
      )}
    </div>
  );
}
