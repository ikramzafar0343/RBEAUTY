/** URL state of a product listing (collections, best sellers and search results). */
export type ListingState = {
  q?: string | undefined;
  sort?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  stock?: "in" | undefined;
};

/** Link to a listing that keeps the shopper's search, sort and filters. */
export function listingHref(basePath: string, state: ListingState, page = 1): string {
  const params = new URLSearchParams();
  for (const key of ["q", "sort", "min", "max", "stock"] as const) {
    const value = state[key];
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }
  if (page > 1) {
    params.set("page", String(page));
  }
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

/** Where to send a page number past the end (old link, narrower filter); null when the page exists. */
export function lastPageHref(basePath: string, state: ListingState, page: number, totalPages: number): string | null {
  const last = Math.max(1, totalPages);
  return page > last ? listingHref(basePath, state, last) : null;
}

export function hasListingFilters(state: ListingState): boolean {
  return state.min !== undefined || state.max !== undefined || state.stock !== undefined;
}
