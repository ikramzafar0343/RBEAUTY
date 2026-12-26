import Link from "next/link";

import { listingHref, type ListingState } from "@/lib/listing-query";

export const COLLECTION_SORTS = [
  { id: "newest", label: "Newest", shortLabel: "Newest", sort: "createdAt", order: "desc" as const },
  { id: "price-asc", label: "Price low to high", shortLabel: "Price ↑", sort: "price", order: "asc" as const },
  { id: "price-desc", label: "Price high to low", shortLabel: "Price ↓", sort: "price", order: "desc" as const },
  { id: "title", label: "Name", shortLabel: "Name", sort: "title", order: "asc" as const },
];

export function resolveSort(id: string | undefined) {
  return COLLECTION_SORTS.find((item) => item.id === id) ?? COLLECTION_SORTS[0]!;
}

/** Sort links for a product listing (server-rendered; each option is a plain link). */
export function CollectionSortNav({ basePath, state }: { basePath: string; state: ListingState }) {
  const selectedId = resolveSort(state.sort).id;
  return (
    <nav className="collection-sort" aria-label="Sort products">
      <span className="collection-sort-label" id="collection-sort-label">
        Sort by
      </span>
      <ul className="collection-sort-track" aria-labelledby="collection-sort-label">
        {COLLECTION_SORTS.map((item) => {
          const active = item.id === selectedId;
          return (
            <li key={item.id}>
              <Link
                href={listingHref(basePath, { ...state, sort: item.id })}
                className={active ? "collection-sort-active" : "collection-sort-link"}
                aria-current={active ? "true" : undefined}
                aria-label={item.label}
              >
                <span className="collection-sort-text collection-sort-text--full">{item.label}</span>
                <span className="collection-sort-text collection-sort-text--short">{item.shortLabel}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
