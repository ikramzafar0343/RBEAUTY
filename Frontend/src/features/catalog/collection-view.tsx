import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { CmsImage } from "@/components/media/cms-image";
import { brandName } from "@/constants/brand";
import { normalizeCategoryFilter } from "@/constants/catalog";
import { COLLECTION_HEROES } from "@/constants/site";
import { CatalogEmptyState } from "@/features/catalog/catalog-empty-state";
import { CollectionSortNav, resolveSort } from "@/features/catalog/collection-sort";
import { ListingFilters, ListingPager, productCountLabel } from "@/features/catalog/listing-controls";
import { toCatalogProduct } from "@/features/catalog/map-product";
import type { CatalogProduct } from "@/features/catalog/product-card";
import { ProductGrid } from "@/features/catalog/product-grid";
import { RitualFeature } from "@/features/catalog/ritual-feature";
import { categoryService } from "@/lib/api/categories";
import { productService } from "@/lib/api/products";
import { hasListingFilters, lastPageHref, type ListingState } from "@/lib/listing-query";
import { getStorefront } from "@/lib/storefront";
import { readWishlist } from "@/lib/wishlist-cookie";

const BEST_SELLERS_HERO = {
  first: "Best",
  second: "Sellers",
  image: "/assets/images/rbeauty-story-primary.jpg",
  alt: `${brandName} best sellers`,
  tone: "mint" as const,
};

export async function CollectionView({
  category,
  page = 1,
  state = {},
  bestSeller = false,
  lookSlug,
}: {
  category: string;
  page?: number | undefined;
  state?: ListingState | undefined;
  bestSeller?: boolean | undefined;
  lookSlug?: string | undefined;
}) {
  const slug = bestSeller ? "best-sellers" : category;
  const filterSlug = bestSeller ? undefined : normalizeCategoryFilter(category);
  const activeCategories =
    !bestSeller && category !== "all" ? await categoryService.listActive() : [];
  const liveMatch = activeCategories.find(
    (item) => item.slug === filterSlug || item.slug === category || (category === "new" && item.slug === "new-arrivals"),
  );
  if (!bestSeller && category !== "all" && !liveMatch && !(category in COLLECTION_HEROES)) {
    notFound();
  }

  const stockHero = bestSeller
    ? BEST_SELLERS_HERO
    : (COLLECTION_HEROES[slug] ?? COLLECTION_HEROES.all);
  if (!stockHero && !liveMatch) {
    notFound();
  }
  const fallbackImage = stockHero?.image ?? "/assets/images/rbeauty-story-primary.jpg";
  const hero = liveMatch
    ? {
        first: liveMatch.label.split(/\s+/)[0] ?? liveMatch.label,
        second: liveMatch.label.split(/\s+/).slice(1).join(" ") || "Collection",
        image: fallbackImage,
        alt: `${liveMatch.label} collection`,
        tone: ("tone" in (stockHero ?? {}) ? (stockHero as { tone: "mint" | "blush" | "olive" }).tone : "mint") as
          | "mint"
          | "blush"
          | "olive",
        intro: `Shop ${liveMatch.label}.`,
        metaTitle: liveMatch.label,
        metaDescription: `Shop ${liveMatch.label} at ${brandName}.`,
      }
    : stockHero!;

  const selected = resolveSort(state.sort);
  const filtered = hasListingFilters(state);
  const currentPage = Math.max(1, page);
  const basePath = bestSeller ? "/best-sellers" : `/collections/${slug}`;

  const [result, wishlist, storefront] = await Promise.all([
    productService.list({
      ...(bestSeller
        ? { bestSeller: true }
        : { category: normalizeCategoryFilter(slug) }),
      limit: 24,
      page: currentPage,
      sort: selected.sort,
      order: selected.order,
      minPrice: state.min,
      maxPrice: state.max,
      stockStatus: state.stock ? "in-stock" : undefined,
    }),
    readWishlist(),
    getStorefront(),
  ]);

  let products: CatalogProduct[] = result.products.map((item) =>
    toCatalogProduct(item, { hotSkus: storefront.content.bestSellerSkus }),
  );
  // Page-number requests always carry totals; fall back to what the page itself proves.
  let totalPages = result.pagination.totalPages ?? result.pagination.page + (result.pagination.hasNext ? 1 : 0);
  const lastPage = lastPageHref(basePath, state, currentPage, totalPages);
  if (lastPage && !lookSlug) {
    redirect(lastPage);
  }
  let paginationPage = result.pagination.page;
  let total = result.pagination.total ?? products.length;

  const publishedLooks =
    !bestSeller && slug === "matching-pairs"
      ? storefront.content.matchingLooks
          .filter((look) => look.published)
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .slice(0, 24)
      : [];
  const activeLook =
    lookSlug && publishedLooks.length > 0
      ? publishedLooks.find((look) => look.slug === lookSlug) ?? null
      : null;

  if (activeLook && activeLook.productIds.length > 0) {
    const lookProducts = await productService.getByIds(activeLook.productIds).catch(() => []);
    const byId = new Map(lookProducts.map((item) => [item.id, item]));
    products = activeLook.productIds
      .map((id) => byId.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .map((item) => toCatalogProduct(item, { hotSkus: storefront.content.bestSellerSkus }));
    totalPages = 1;
    paginationPage = 1;
    total = products.length;
  }

  if (bestSeller && !filtered && products.length === 0) {
    const fallback = await productService.getBySkus(storefront.content.bestSellerSkus);
    products = fallback.map((item) =>
      toCatalogProduct(item, { hotSkus: storefront.content.bestSellerSkus }),
    );
    totalPages = 1;
    paginationPage = 1;
    total = products.length;
  }

  const splitIndex = Math.min(6, products.length);
  const before = products.slice(0, splitIndex);
  const after = products.slice(splitIndex);
  const heroImage =
    (bestSeller ? undefined : storefront.content.collectionImages[slug]) ?? hero.image;
  const heroPoster = bestSeller
    ? undefined
    : storefront.content.collectionImagePosters[slug]?.trim() || undefined;
  const titles = bestSeller
    ? { first: BEST_SELLERS_HERO.first, second: BEST_SELLERS_HERO.second }
    : (storefront.content.collectionTitles[slug] ?? {
        first: hero.first,
        second: hero.second,
      });

  return (
    <div className="min-h-screen bg-brand-bg">
      <section className={`collection-hero collection-hero--${hero.tone}`}>
        <div className="collection-hero-stage" aria-hidden="true">
          <CmsImage
            src={heroImage}
            alt=""
            fill
            preload
            sizes="100vw"
            className="collection-hero-media"
          />
          <span className="collection-hero-shade" />
        </div>
        <div className="collection-hero-copy">
          <h1 className="collection-hero-title">
            {titles.first} <span className="collection-hero-title-accent">{titles.second}</span>
          </h1>
        </div>
        <div className="collection-hero-fade" aria-hidden="true" />
      </section>
      <section className="collection-catalog">
        {activeLook ? (
          <div className="collection-look-banner">
            <p className="features-support">
              <Link href="/collections/matching-pairs" className="features-card-link">
                All matching sets
              </Link>
            </p>
            <h2 className="features-card-title">{activeLook.title}</h2>
            {activeLook.description ? <p className="features-card-copy">{activeLook.description}</p> : null}
            <p className="features-card-copy">Add each piece separately — live price and stock on every product.</p>
          </div>
        ) : null}
        {!activeLook && publishedLooks.length > 0 ? (
          <div className="features-grid" style={{ marginBottom: "2rem" }}>
            {publishedLooks.map((look) => (
              <article key={look.id} className="features-card">
                {look.coverSrc ? (
                  <CmsImage
                    src={look.coverSrc}
                    alt=""
                    width={480}
                    height={360}
                    sizes="(max-width: 767px) 90vw, 20rem"
                    className="features-card-image"
                  />
                ) : null}
                <h2 className="features-card-title">{look.title}</h2>
                {look.description ? <p className="features-card-copy">{look.description}</p> : null}
                <p className="features-card-copy">
                  {look.productIds.length} piece{look.productIds.length === 1 ? "" : "s"} — prices and sizes on each product.
                </p>
                <Link href={`/collections/matching-pairs?look=${encodeURIComponent(look.slug)}`} className="features-card-link">
                  View look
                </Link>
              </article>
            ))}
          </div>
        ) : null}
        {products.length > 0 || filtered || (!bestSeller && !activeLook && storefront.content.collectionSeo[slug]?.intro) ? (
          <div className="collection-toolbar">
            <div className="collection-toolbar-meta">
              {products.length > 0 ? (
                <p className="collection-toolbar-count">
                  {productCountLabel(total, paginationPage, totalPages)}
                </p>
              ) : null}
              {!bestSeller && !activeLook && storefront.content.collectionSeo[slug]?.intro ? (
                <p className="collection-toolbar-lead">{storefront.content.collectionSeo[slug]?.intro}</p>
              ) : null}
            </div>
            {products.length > 0 || filtered ? (
              <>
                <CollectionSortNav basePath={basePath} state={state} />
                <ListingFilters basePath={basePath} state={state} />
              </>
            ) : null}
          </div>
        ) : null}
        {before.length > 0 ? (
          <ProductGrid
            products={before}
            wishlistIds={wishlist.ids}
            currency={storefront.commerce.currency}
            tileColors={storefront.content.productCardColors}
          />
        ) : null}
        {products.length > 0 ? (
          <RitualFeature
            image={heroImage}
            {...(heroPoster ? { poster: heroPoster } : {})}
            alt={hero.alt}
            tone={hero.tone}
            category={bestSeller ? "all" : slug}
          />
        ) : null}
        {after.length > 0 ? (
          <ProductGrid
            products={after}
            wishlistIds={wishlist.ids}
            currency={storefront.commerce.currency}
            tileColors={storefront.content.productCardColors}
          />
        ) : null}
        {products.length === 0 && filtered ? (
          <p className="listing-no-match">No products match these filters. Change or clear them to see more.</p>
        ) : null}
        {products.length === 0 && !filtered && publishedLooks.length === 0 ? (
          <CatalogEmptyState
            eyebrow="Collection"
            title={slug === "matching-pairs" ? "No matching sets yet" : "No products in this collection"}
            copy={
              slug === "matching-pairs"
                ? "Curated looks will appear here once published in admin. Browse the full shop meanwhile."
                : "Products for this collection are not listed yet. Browse the full shop or check new arrivals while we prepare more."
            }
            primaryHref="/collections/all"
            primaryLabel="Shop All"
            secondaryHref="/collections/new"
            secondaryLabel="New Arrivals"
          />
        ) : null}
        <ListingPager basePath={basePath} state={state} page={paginationPage} totalPages={totalPages} />
      </section>
    </div>
  );
}
