import {
  DEFAULT_STOREFRONT_CONTENT,
  MEGA_MENU_IDS,
  type StorefrontContent,
  type StorefrontShopCategory,
} from "@/constants/storefront";

const VIDEO_SRC = /\.(mp4|webm|mov)(\?|#|$)/i;

export function isVideoSrc(src: string): boolean {
  return VIDEO_SRC.test(src);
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
  const shopCategories = content.shopCategories.map((category, index) => ({
    ...category,
    image: category.image.trim() || defaultCategoryImage(category, index),
    alt: category.title.trim() || category.alt,
  }));
  const hasHeroVideo = content.heroVideoSrc.trim() !== "";
  const collectionImagePosters = Object.fromEntries(
    Object.entries(content.collectionImages).map(([key, src]) => [
      key,
      isVideoSrc(src) ? (content.collectionImagePosters[key] ?? "") : "",
    ]),
  );
  return {
    ...content,
    heroProductAlt: content.heroProductAlt.trim() || content.heroHeadline.trim(),
    heroVideoMobileSrc: hasHeroVideo ? content.heroVideoMobileSrc : "",
    heroVideoPosterSrc: hasHeroVideo ? content.heroVideoPosterSrc : "",
    productHighlightsFloats: { seeds: "", slice: "", leaf: "", petal: "", droplet: "" },
    faqImageAlt: content.faqImageAlt.trim() || "Frequently asked questions",
    faqItems: content.faqItems.filter((item) => item.question.trim() && item.answer.trim()),
    shopCategories,
    shopImages: Object.fromEntries(shopCategories.map((item) => [item.id, item.image])),
    shopCardColors: Object.fromEntries(shopCategories.map((item) => [item.id, item.color])),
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
