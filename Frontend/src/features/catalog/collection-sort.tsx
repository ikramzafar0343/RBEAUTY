import Link from "next/link";

export const COLLECTION_SORTS = [
  { id: "newest", label: "Newest", shortLabel: "Newest", sort: "createdAt", order: "desc" as const },
  { id: "price-asc", label: "Price low to high", shortLabel: "Price ↑", sort: "price", order: "asc" as const },
  { id: "price-desc", label: "Price high to low", shortLabel: "Price ↓", sort: "price", order: "desc" as const },
  { id: "title", label: "Name", shortLabel: "Name", sort: "title", order: "asc" as const },
];

/** Sort links for a collection listing (server-rendered; each option is a plain link). */
export function CollectionSortNav({ basePath, selectedId }: { basePath: string; selectedId: string | undefined }) {
  return (
    <nav className="collection-sort" aria-label="Sort products">
      <span className="collection-sort-label" id="collection-sort-label">
        Sort by
      </span>
      <div className="collection-sort-track" role="list" aria-labelledby="collection-sort-label">
        {COLLECTION_SORTS.map((item) => {
          const active = item.id === selectedId;
          return (
            <Link
              key={item.id}
              href={`${basePath}?sort=${item.id}`}
              role="listitem"
              className={active ? "collection-sort-active" : "collection-sort-link"}
              aria-current={active ? "true" : undefined}
              title={item.label}
            >
              <span className="collection-sort-text collection-sort-text--full">{item.label}</span>
              <span className="collection-sort-text collection-sort-text--short">{item.shortLabel}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
