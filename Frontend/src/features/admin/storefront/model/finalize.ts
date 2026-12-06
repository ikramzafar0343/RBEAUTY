import {
  DEFAULT_STOREFRONT_CONTENT,
  MEGA_MENU_IDS,
  PRODUCT_CARD_COATS,
  type StorefrontContent,
  type StorefrontShopCategory,
} from "@/constants/storefront";

const VIDEO_SRC = /\.(mp4|webm|mov)(\?|#|$)/i;

export function isVideoSrc(src: string): boolean {
  return VIDEO_SRC.test(src);
}

/** Keep optional mobile backdrop aligned with the active desktop mode (or clear it). */
function normalizeMobileBackdrop(
  mode: StorefrontContent["heroBackdropMode"],
  mobileSrcRaw: string,
  mobilePosterRaw: string,
): { src: string; poster: string } {
  if (mode === "color") {
    return { src: "", poster: "" };
  }
  const mobileSrc = mobileSrcRaw.trim();
  if (!mobileSrc) {
    return { src: "", poster: "" };
  }
  const mobileIsVideo = isVideoSrc(mobileSrc);
  if (mode === "image") {
    return mobileIsVideo ? { src: "", poster: "" } : { src: mobileSrc, poster: "" };
  }
  return mobileIsVideo ? { src: mobileSrc, poster: mobilePosterRaw.trim() } : { src: "", poster: "" };
}

function defaultCategoryImage(category: StorefrontShopCategory, index: number): string {
  return (
    DEFAULT_STOREFRONT_CONTENT.shopCategories.find((item) => item.id === category.id)?.image ??
    DEFAULT_STOREFRONT_CONTENT.shopCategories[index]?.image ??
    ""
  );
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Normalise an edited content document before it is saved as the draft. Keeps the rules the
 * old publish form enforced, so the storefront renders exactly what the editor previewed:
 * - the hero video is one render (desktop + mobile + poster) — saved together or cleared together;
 * - a cleared category tile falls back to its stock image; `shopImages` / `shopCardColors` mirror the tiles;
 * - video posters exist only next to a video; empty FAQ rows and nameless matching looks are dropped;
 * - the menswear storefront has no floating highlight cut-outs.
 */
export function finalizeStorefrontContent(content: StorefrontContent): StorefrontContent {
  const shopCategories = content.shopCategories
    .filter((category) => category.title.trim() && category.href.trim())
    .slice(0, 12)
    .map((category, index) => ({
      ...category,
      title: category.title.trim(),
      description: category.description.trim(),
      href: category.href.trim(),
      image: category.image.trim() || defaultCategoryImage(category, index),
      alt: category.title.trim() || category.alt,
    }));
  const hasHeroVideo = content.heroVideoSrc.trim() !== "";
  const backdropSrc = content.heroBackdropSrc.trim();
  const backdropIsVideo = Boolean(backdropSrc) && isVideoSrc(backdropSrc);
  let heroBackdropMode = content.heroBackdropMode;
  if (heroBackdropMode === "image" && backdropIsVideo) {
    heroBackdropMode = "video";
  } else if (heroBackdropMode === "video" && backdropSrc && !backdropIsVideo) {
    heroBackdropMode = "image";
  } else if (heroBackdropMode !== "color" && !backdropSrc) {
    heroBackdropMode = "color";
  }
  const heroMobile = normalizeMobileBackdrop(
    heroBackdropMode,
    content.heroBackdropMobileSrc,
    content.heroBackdropMobilePosterSrc,
  );
  const whyBackdropSrc = content.productHighlightsBackdropSrc.trim();
  const whyBackdropIsVideo = Boolean(whyBackdropSrc) && isVideoSrc(whyBackdropSrc);
  let productHighlightsBackdropMode = content.productHighlightsBackdropMode;
  if (productHighlightsBackdropMode === "image" && whyBackdropIsVideo) {
    productHighlightsBackdropMode = "video";
  } else if (productHighlightsBackdropMode === "video" && whyBackdropSrc && !whyBackdropIsVideo) {
    productHighlightsBackdropMode = "image";
  } else if (productHighlightsBackdropMode !== "color" && !whyBackdropSrc) {
    productHighlightsBackdropMode = "color";
  }
  const whyMobile = normalizeMobileBackdrop(
    productHighlightsBackdropMode,
    content.productHighlightsBackdropMobileSrc,
    content.productHighlightsBackdropMobilePosterSrc,
  );
  const collectionImagePosters = Object.fromEntries(
    Object.entries(content.collectionImages).map(([key, src]) => [
      key,
      isVideoSrc(src) ? (content.collectionImagePosters[key] ?? "") : "",
    ]),
  );
  const bestSellerEntries = content.bestSellerSkus
    .map((sku, index) => ({
      sku: sku.trim().toUpperCase(),
      color:
        content.bestSellerColors[index] ??
        PRODUCT_CARD_COATS[index % PRODUCT_CARD_COATS.length] ??
        "#d0d5d2",
    }))
    .filter((entry) => entry.sku)
    .slice(0, 8);

  return {
    ...content,
    heroProductAlt: content.heroProductAlt.trim() || content.heroHeadline.trim(),
    heroVideoMobileSrc: hasHeroVideo ? content.heroVideoMobileSrc : "",
    heroVideoPosterSrc: hasHeroVideo ? content.heroVideoPosterSrc : "",
    heroBackdropMode,
    heroBackdropSrc: backdropSrc,
    heroBackdropPosterSrc: backdropIsVideo ? content.heroBackdropPosterSrc.trim() : "",
    heroBackdropMobileSrc: heroMobile.src,
    heroBackdropMobilePosterSrc: heroMobile.poster,
    productHighlightsBackdropMode,
    productHighlightsBackdropSrc: whyBackdropSrc,
    productHighlightsBackdropPosterSrc: whyBackdropIsVideo
      ? content.productHighlightsBackdropPosterSrc.trim()
      : "",
    productHighlightsBackdropMobileSrc: whyMobile.src,
    productHighlightsBackdropMobilePosterSrc: whyMobile.poster,
    productHighlightsFloats: { seeds: "", slice: "", leaf: "", petal: "", droplet: "" },
    glowStatsImage: "",
    faqImageAlt: content.faqImageAlt.trim() || "Frequently asked questions",
    faqItems: content.faqItems.filter((item) => item.question.trim() && item.answer.trim()).slice(0, 5),
    productHighlightsAlt: content.productHighlightsAlt.trim() || content.productHighlightsMark.trim() || "Highlight",
    productHighlightsMark: content.productHighlightsMark.trim(),
    productHighlightsLead: content.productHighlightsLead.trim(),
    productHighlightsCards: content.productHighlightsCards.map((card) => ({
      ...card,
      title: card.title.trim(),
      description: card.description.trim(),
    })),
    shopCategories,
    shopImages: Object.fromEntries(shopCategories.map((item) => [item.id, item.image])),
    shopCardColors: Object.fromEntries(shopCategories.map((item) => [item.id, item.color])),
    bestSellerSkus: bestSellerEntries.map((entry) => entry.sku),
    bestSellerColors: bestSellerEntries.map((entry) => entry.color),
    collectionImagePosters,
    customTack: {
      ...content.customTack,
      image: content.customTack.image.trim() || DEFAULT_STOREFRONT_CONTENT.customTack.image,
    },
    riderGallery: {
      ...content.riderGallery,
      items: content.riderGallery.items.map((item, index) => {
        const src = item.src.trim() || DEFAULT_STOREFRONT_CONTENT.riderGallery.items[index]?.src || "";
        return { ...item, src, poster: isVideoSrc(src) ? (item.poster ?? "") : "" };
      }),
    },
    megaMenus: Object.fromEntries(
      MEGA_MENU_IDS.map((menuId) => [
        menuId,
        {
          ...content.megaMenus[menuId],
          cards: content.megaMenus[menuId].cards.map((card, index) => ({
            ...card,
            image: card.image.trim() || DEFAULT_STOREFRONT_CONTENT.megaMenus[menuId].cards[index]?.image || "",
          })),
        },
      ]),
    ) as StorefrontContent["megaMenus"],
    matchingLooks: content.matchingLooks
      .map((look, index) => ({
        ...look,
        title: look.title.trim(),
        slug: slugify(look.slug || look.title),
        description: look.description.trim(),
        coverSrc: look.coverSrc.trim(),
        productIds: look.productIds.map((id) => id.trim()).filter(Boolean).slice(0, 12),
        sortOrder: index,
      }))
      .filter((look) => look.title && look.slug),
  };
}

/**
 * A category tile's new photo also updates mega-menu cards that link to the same collection and
 * were still showing the tile's previous photo (the old editor kept these in sync on publish).
 */
export function syncMegaCardsWithCategory(
  content: StorefrontContent,
  href: string,
  previousImage: string,
  nextImage: string,
): StorefrontContent["megaMenus"] {
  return Object.fromEntries(
    MEGA_MENU_IDS.map((menuId) => [
      menuId,
      {
        ...content.megaMenus[menuId],
        cards: content.megaMenus[menuId].cards.map((card) =>
          card.href === href && card.image === previousImage ? { ...card, image: nextImage } : card,
        ),
      },
    ]),
  ) as StorefrontContent["megaMenus"];
}
