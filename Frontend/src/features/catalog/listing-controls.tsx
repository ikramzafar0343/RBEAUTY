import Link from "next/link";

import { hasListingFilters, listingHref, type ListingState } from "@/lib/listing-query";

/** Price and stock filter: a plain GET form, so it works before and without JavaScript. */
export function ListingFilters({ basePath, state }: { basePath: string; state: ListingState }) {
  const filtered = hasListingFilters(state);
  return (
    <details className="listing-filter-box" open={filtered}>
      <summary>Filter by price and stock{filtered ? " (on)" : ""}</summary>
      <form action={basePath} className="listing-filters" aria-label="Filter products">
        {state.q ? <input type="hidden" name="q" value={state.q} /> : null}
        {state.sort ? <input type="hidden" name="sort" value={state.sort} /> : null}
        <label className="listing-filter">
          <span>Min price</span>
          <input name="min" type="number" inputMode="decimal" min={0} step="any" defaultValue={state.min ?? ""} />
        </label>
        <label className="listing-filter">
          <span>Max price</span>
          <input name="max" type="number" inputMode="decimal" min={0} step="any" defaultValue={state.max ?? ""} />
        </label>
        <label className="listing-filter-check">
          <input name="stock" type="checkbox" value="in" defaultChecked={state.stock === "in"} />
          <span>In stock only</span>
        </label>
        <button type="submit" className="listing-filter-apply">
          Apply
        </button>
        {filtered ? (
          <Link href={listingHref(basePath, { q: state.q, sort: state.sort })} className="listing-filter-clear">
            Clear filters
          </Link>
        ) : null}
      </form>
    </details>
  );
}

export function ListingPager({
  basePath,
  state,
  page,
  totalPages,
}: {
  basePath: string;
  state: ListingState;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) {
    return null;
  }
  return (
    <nav className="collection-pager" aria-label="Pages">
      {page > 1 ? <Link href={listingHref(basePath, state, page - 1)}>Previous</Link> : null}
      <span>
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? <Link href={listingHref(basePath, state, page + 1)}>Next</Link> : null}
    </nav>
  );
}

export function productCountLabel(total: number, page: number, totalPages: number): string {
  const count = `${total} product${total === 1 ? "" : "s"}`;
  return totalPages > 1 ? `${count} · page ${page} of ${totalPages}` : count;
}
