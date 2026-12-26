import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { brandName } from "@/constants/brand";
import { CollectionView } from "@/features/catalog/collection-view";
import { parseCollectionQuery, toListingState } from "@/lib/route-params";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Best Sellers",
  description: `The most popular barber gear from ${brandName}.`,
  path: "/best-sellers",
});

export default async function BestSellersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseCollectionQuery(await searchParams);
  if (!query) {
    notFound();
  }
  return <CollectionView category="all" bestSeller state={toListingState(query)} page={query.page ?? 1} />;
}
