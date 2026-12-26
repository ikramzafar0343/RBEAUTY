import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { brandName } from "@/constants/brand";
import { CollectionView } from "@/features/catalog/collection-view";
import { parseCollectionQuery, toListingState } from "@/lib/route-params";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Shop All",
  description: `Shop the full ${brandName} collection.`,
  path: "/collections/all",
});

export default async function CollectionsIndexPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseCollectionQuery(await searchParams);
  if (!query) {
    notFound();
  }
  return <CollectionView category="all" state={toListingState(query)} page={query.page ?? 1} />;
}
