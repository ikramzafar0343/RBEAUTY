import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { brandName } from "@/constants/brand";
import { CollectionView } from "@/features/catalog/collection-view";
import { slugSchema } from "@/lib/api/path";
import { parseCollectionQuery, toListingState } from "@/lib/route-params";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";

type CollectionPageProps = {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function readCategory(params: CollectionPageProps["params"]): Promise<string> {
  const category = slugSchema.safeParse((await params).category);
  if (!category.success) {
    notFound();
  }
  return category.data;
}

export async function generateMetadata({ params }: CollectionPageProps): Promise<Metadata> {
  const category = await readCategory(params);
  const storefront = await getStorefront();
  const seo = storefront.content.collectionSeo[category];
  const titles = storefront.content.collectionTitles[category];
  const title = seo?.metaTitle || (titles ? `${titles.first} ${titles.second}`.trim() : "Collection");
  return pageMetadata({
    title,
    description: seo?.metaDescription || `Shop ${title.toLowerCase()} from ${brandName}.`,
    path: `/collections/${category}`,
  });
}

export default async function CollectionCategoryPage({ params, searchParams }: CollectionPageProps) {
  const [category, query] = await Promise.all([readCategory(params), searchParams.then(parseCollectionQuery)]);
  if (!query) {
    notFound();
  }
  return <CollectionView category={category} state={toListingState(query)} page={query.page ?? 1} lookSlug={query.look} />;
}
