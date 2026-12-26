import type { Metadata } from "next";
import nextDynamic from "next/dynamic";

import { HomeMotion } from "@/components/motion/home-motion";
import { brandDescription } from "@/constants/brand";
import { getCategoryPath } from "@/constants/catalog";
import { HOME_TESTIMONIALS } from "@/constants/site";
import { PRODUCT_CARD_COATS } from "@/constants/storefront";
import { BestSellers } from "@/features/catalog/best-sellers";
import { HeroHome } from "@/features/catalog/hero-home";
import { LookFinder } from "@/features/catalog/look-finder";
import { resolveBestSellers } from "@/features/catalog/resolve-best-sellers";
import { ShopByCategory } from "@/features/catalog/shop-by-category";
import { categoryService } from "@/lib/api/categories";
import { paymentService } from "@/lib/api/payments";
import { productService } from "@/lib/api/products";
import { paymentLabel } from "@/lib/payment-text";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";
import { readWishlist } from "@/lib/wishlist-cookie";

/** Below-the-fold chunks hydrate after the hero — keeps cold navigations snappy. */
const Features = nextDynamic(() => import("@/features/catalog/features").then((m) => m.Features));
const ProductHighlights = nextDynamic(() =>
  import("@/features/catalog/product-highlights").then((m) => m.ProductHighlights),
);
const WhyRbeauty = nextDynamic(() =>
  import("@/features/catalog/why-rbeauty").then((m) => m.WhyRbeauty),
);
const BrandStory = nextDynamic(() => import("@/features/catalog/brand-story").then((m) => m.BrandStory));
const Lookbook = nextDynamic(() =>
  import("@/features/catalog/lookbook").then((m) => m.Lookbook),
);
const HomeTestimonials = nextDynamic(() =>
  import("@/features/catalog/home-testimonials").then((m) => m.HomeTestimonials),
);
const SizeFitGuide = nextDynamic(() =>
  import("@/features/catalog/size-fit-guide").then((m) => m.SizeFitGuide),
);
const HomeFaq = nextDynamic(() => import("@/features/catalog/home-faq").then((m) => m.HomeFaq));
const BrandStatement = nextDynamic(() => import("@/features/catalog/brand-statement").then((m) => m.BrandStatement));

export const metadata: Metadata = pageMetadata({
  title: "Barber Clippers, Shears & Styling Products",
  description: brandDescription,
  path: "/",
});

export default async function HomePage() {
  const [storefront, wishlist, homepageCategories, payments] = await Promise.all([
    getStorefront(),
    readWishlist(),
    categoryService.listHomepage(),
    paymentService.displayOptions(),
  ]);
  // Homepage rail follows the product Best seller toggle (newest first, max 3).
  const flagged = await productService.list({
    bestSeller: true,
    limit: 3,
    sort: "createdAt",
    order: "desc",
  });
  const bestSellers = resolveBestSellers(flagged.products, wishlist.ids, storefront.content.bestSellerColors);
  const shopCategories = homepageCategories.map((category, index) => ({
    id: category.slug,
    title: category.label,
    description: category.description,
    href: getCategoryPath(category.slug),
    image: category.imageUrl,
    alt: category.label,
    icon: "stitch",
    color: category.cardColor || PRODUCT_CARD_COATS[index % PRODUCT_CARD_COATS.length] || "#E8E8E8",
    hidden: false,
    glow: { glowMode: category.glowMode, glowColor: category.glowColor },
  }));

  return (
    <div className="home-flow">
      <HomeMotion />
      <HeroHome content={storefront.content} />
      <LookFinder />
      <ShopByCategory categories={shopCategories} payment={paymentLabel(payments)} />
      <BestSellers items={bestSellers} currency={storefront.commerce.currency} />
      <Features content={storefront.content} />
      <ProductHighlights content={storefront.content} />
      {storefront.content.disciplinesSection.items.length > 0 &&
      storefront.content.disciplinesSection.title ? (
        <WhyRbeauty content={storefront.content.disciplinesSection} />
      ) : null}
      <BrandStory content={storefront.content} />
      {storefront.content.riderGallery.items.length > 0 ? (
        <Lookbook content={storefront.content.riderGallery} />
      ) : null}
      {HOME_TESTIMONIALS.length > 0 ? <HomeTestimonials /> : null}
      <SizeFitGuide />
      <HomeFaq content={storefront.content} />
      <BrandStatement image={storefront.content.glowStatsImage} />
    </div>
  );
}
