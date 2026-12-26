import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SearchResults } from "@/features/catalog/search-results";
import { parseCollectionQuery } from "@/lib/route-params";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Search",
  description: "Search barber clippers, shears, styling products, tools and kits.",
  path: "/search",
  index: false,
});

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseCollectionQuery(await searchParams);
  if (!query) {
    notFound();
  }
  const { page, q, sort, min, max, stock } = query;
  return <SearchResults state={{ q, sort, min, max, stock }} page={page ?? 1} />;
}
