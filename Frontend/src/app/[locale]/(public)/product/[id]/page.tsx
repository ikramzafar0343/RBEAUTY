import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { CmsImage } from "@/components/media/cms-image";
import { brandName } from "@/constants/brand";
import { CATEGORY_LABELS, getCategoryPath } from "@/constants/catalog";
import { productImageUrls, toCatalogProduct } from "@/features/catalog/map-product";
import { ProductBuyBox } from "@/features/catalog/product-buy-box";
import { ProductGallery } from "@/features/catalog/product-gallery";
import { ProductGrid } from "@/features/catalog/product-grid";
import { ProductTabs } from "@/features/catalog/product-tabs";
import { productIdSchema } from "@/lib/api/path";
import { paymentService } from "@/lib/api/payments";
import { productService } from "@/lib/api/products";
import { AppError } from "@/lib/app-error";
import { paymentLabel } from "@/lib/payment-text";
import { JsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { productJsonLd } from "@/lib/seo/structured-data";
import { absoluteUrl } from "@/lib/site-url";
import { getStorefront } from "@/lib/storefront";
import { readWishlist } from "@/lib/wishlist-cookie";
import type { SerializedProduct } from "@/types/product";

/** Shared by metadata and page (one upstream read per request). Bad ids and real 404s → notFound(). */
const loadProduct = cache(async (rawId: string): Promise<SerializedProduct> => {
  const id = productIdSchema.safeParse(rawId);
  if (!id.success) {
    notFound();
  }
  try {
    return await productService.details(id.data);
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      notFound();
    }
    throw error;
  }
});

type ProductPageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const product = await loadProduct((await params).id);
  return pageMetadata({
    title: product.title,
    description: product.description.intro || product.description.detail || `${product.title} from ${brandName}`,
    path: `/product/${product.id}`,
    image: productImageUrls(product)[0],
  });
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const product = await loadProduct((await params).id);
  const images = productImageUrls(product);
  const uniqueImages = images.filter((image, index) => images.indexOf(image) === index);
  // Colour photos join the gallery so picking a colour can show its picture.
  const colorImages = product.colors.flatMap((item) => (item.imageUrl ? [item.imageUrl] : []));
  const galleryImages = [...new Set([...uniqueImages, ...colorImages])];
  const category = product.category;
  const [relatedRaw, wishlist, storefront, payments] = await Promise.all([
    productService.list({ category, limit: 8 }),
    readWishlist(),
    getStorefront(),
    paymentService.displayOptions(),
  ]);
  const lookMateIds = storefront.content.matchingLooks
    .filter((look) => look.published && look.productIds.includes(product.id))
    .flatMap((look) => look.productIds)
    .filter((mateId, index, all) => mateId !== product.id && all.indexOf(mateId) === index)
    .slice(0, 3);
  const lookProducts =
    lookMateIds.length > 0
      ? (await productService.getByIds(lookMateIds)).map((item) =>
          toCatalogProduct(item, { hotSkus: storefront.content.bestSellerSkus }),
        )
      : [];
  const related =
    lookProducts.length > 0
      ? lookProducts.slice(0, 3)
      : relatedRaw.products
          .filter((item) => item.id !== product.id)
          .slice(0, 3)
          .map((item) => toCatalogProduct(item, { hotSkus: storefront.content.bestSellerSkus }));
  const wished = wishlist.ids.includes(product.id);
  const featureImage = uniqueImages[1];
  const words = product.title.trim().split(/\s+/);
  const titleAccent = words.length > 1 ? words.pop() : "";
  const titlePrimary = words.join(" ") || product.title;
  const highlights = product.description.highlights.slice(0, 3);

  const jsonLd = productJsonLd(product, {
    url: absoluteUrl(`/product/${product.id}`),
    currency: storefront.commerce.currency,
    brand: brandName,
    imageUrls: uniqueImages.map((image) => absoluteUrl(image)),
  });

  return (
    <div className="product-detail-page">
      <JsonLd data={jsonLd} />
      <div className="product-detail-inner">
        <nav className="product-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/collections/all">Shop All</Link>
          <span aria-hidden="true">/</span>
          <Link href={getCategoryPath(category)}>{CATEGORY_LABELS[category] ?? "Shop All"}</Link>
          <span aria-hidden="true">/</span>
          <span className="text-text-sub">{product.title}</span>
        </nav>
        <div className="product-hero">
          <ProductGallery images={galleryImages} title={product.title} />
          <ProductBuyBox
            currency={storefront.commerce.currency}
            payment={paymentLabel(payments)}
            product={{
              id: product.id,
              title: product.title,
              sku: product.sku,
              category: CATEGORY_LABELS[category] ?? brandName,
              intro: product.description.intro,
              price: product.effectivePrice,
              originalPrice: product.originalPrice,
              sizes: [...product.sizes],
              colors: product.colors.map((item) => ({ name: item.name, hex: item.hex, imageUrl: item.imageUrl ?? null })),
              wished,
              stock: product.stock,
              variants: [...product.variants],
            }}
          />
        </div>
        <ProductTabs
          product={{
            description: {
              intro: product.description.intro,
              detail: product.description.detail,
              highlights: [...product.description.highlights],
            },
            returnPolicy: product.returnPolicy,
          }}
        />
        {featureImage ? (
          <div className="product-feature-grid">
            <div className="product-feature-well">
              <CmsImage
                src={featureImage}
                alt={`${product.title} detail`}
                fill
                sizes="(min-width: 1024px) 28vw, 80vw"
                className="product-feature-still"
              />
            </div>
            <div className="product-feature-copy">
              <p className="product-feature-label">In The Collection</p>
              <h2 className="product-feature-title">
                {titlePrimary}
                {titleAccent ? (
                  <>
                    {" "}
                    <span className="product-feature-title-accent">{titleAccent}</span>
                  </>
                ) : null}
              </h2>
              <p className="product-feature-desc">{product.description.detail || product.description.intro}</p>
              {highlights.length > 0 ? (
                <ul className="product-feature-list">
                  {highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ) : null}
        {related.length > 0 ? (
          <section className="product-carousel-section product-carousel-section--last">
            <h2 className="product-section-title">
              You May <span className="product-section-title-accent">Also Like</span>
            </h2>
            <ProductGrid products={related} wishlistIds={wishlist.ids} currency={storefront.commerce.currency} tileColors={storefront.content.productCardColors} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
