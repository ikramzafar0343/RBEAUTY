import {
  asAssetSrc,
  asBrandText,
  asHeroBackdropMode,
  asHex,
  asHexList,
  asHexMap,
  asImageMap,
  asRecord,
  asStoredText,
  asText,
} from "@/constants/storefront/coerce";
import { DEFAULT_STOREFRONT_CONTENT } from "@/constants/storefront/defaults";
import { DEFAULT_STOREFRONT_THEME, PRODUCT_CARD_COATS, resolveHorseCoatColor } from "@/constants/storefront/palette";
import { asCollectionSeo, asCustomTack, asDisciplinesSection, asMatchingLooks, asMegaMenus, asNavLinks, asRiderGallery, asShopCategories } from "@/constants/storefront/sections";
import type {
  StorefrontCollectionTitle,
  StorefrontContent,
  StorefrontFaqItem,
  StorefrontFeature,
  StorefrontProductHighlight,
  StorefrontProductHighlightCorner,
} from "@/constants/storefront/types";
import { PRODUCT_HIGHLIGHT_ICONS } from "@/constants/storefront/types";

const MAX_BEST_SELLERS = 8;

/** Full storefront content normaliser and nav-image resolution. */
function asFaqItems(value: unknown): StorefrontFaqItem[] {
  const fallback = DEFAULT_STOREFRONT_CONTENT.faqItems;
  if (!Array.isArray(value)) {
    return fallback;
  }
  const seen = new Set<string>();
  const items = value
    .map((item, index) => {
      const record = asRecord(item);
      const preferred = asText(record.id, fallback[index]?.id ?? `faq-${index + 1}`);
      let id = preferred;
      if (seen.has(id)) {
        id = `${preferred}-${index + 1}`;
      }
      seen.add(id);
      return {
        id,
        question: asBrandText(record.question, fallback[index]?.question ?? ""),
        answer: asBrandText(record.answer, fallback[index]?.answer ?? ""),
      };
    })
    .filter((item) => item.question && item.answer)
    .slice(0, 5);

  // Empty → defaults only. Do not revive the full default set when CMS has a shorter list.
  if (items.length === 0) {
    return fallback;
  }
  return items;
}

function asFeatures(value: unknown): StorefrontFeature[] {
  const fallback = DEFAULT_STOREFRONT_CONTENT.features;
  if (!Array.isArray(value)) {
    return fallback;
  }
  const items = value
    .map((item, index) => {
      const record = asRecord(item);
      return {
        title: asBrandText(record.title, fallback[index]?.title ?? ""),
        description: asBrandText(record.description, fallback[index]?.description ?? ""),
        icon: asText(record.icon, fallback[index]?.icon ?? "leather"),
      };
    })
    .filter((item) => item.title && item.description)
    .slice(0, 4);
  const stale = items.some((item) =>
    /\b(saddle|bridle|halter|equestrian|tack|premium leather|pakistani craft|north america|united states|canada)\b/i.test(
      `${item.title} ${item.description}`,
    ),
  );
  if (items.length === 0 || stale) {
    return fallback;
  }
  return items;
}

const HIGHLIGHT_CORNERS: StorefrontProductHighlightCorner[] = ["tl", "tr", "bl", "br"];

function asHighlightCorner(value: unknown, fallback: StorefrontProductHighlightCorner): StorefrontProductHighlightCorner {
  const text = String(value ?? "").trim();
  return HIGHLIGHT_CORNERS.includes(text as StorefrontProductHighlightCorner)
    ? (text as StorefrontProductHighlightCorner)
    : fallback;
}

function asHighlightIcon(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  return (PRODUCT_HIGHLIGHT_ICONS as readonly string[]).includes(text) ? text : fallback;
}

function asProductHighlightsCards(value: unknown): StorefrontProductHighlight[] {
  const fallback = DEFAULT_STOREFRONT_CONTENT.productHighlightsCards;
  const incoming = Array.isArray(value) ? value.map((item) => asRecord(item)) : [];
  return HIGHLIGHT_CORNERS.map((corner, index) => {
    const record =
      incoming.find((item) => asHighlightCorner(item.corner, corner) === corner) ??
      asRecord(incoming[index]) ??
      {};
    const stock = fallback[index] ?? fallback[0]!;
    return {
      id: asText(record.id, stock.id),
      corner,
      title: asBrandText(record.title, stock.title),
      description: asBrandText(record.description, stock.description),
      icon: asHighlightIcon(record.icon, stock.icon),
    };
  });
}

function asCollectionTitles(value: unknown): Record<string, StorefrontCollectionTitle> {
  const fallback = DEFAULT_STOREFRONT_CONTENT.collectionTitles;
  const record = asRecord(value);
  const next: Record<string, StorefrontCollectionTitle> = { ...fallback };
  for (const key of Object.keys(fallback)) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) {
      continue;
    }
    const item = asRecord(record[key]);
    const current = fallback[key];
    if (!current) {
      continue;
    }
    const first = asBrandText(item.first, current.first);
    const second = asBrandText(item.second, current.second);
    if (
      (key === "matching-pairs" && /\bpairs?\b/i.test(`${first} ${second}`)) ||
      (key === "shoes" && /^shoes$/i.test(second.trim())) ||
      (key === "shirts" && /^men'?s$/i.test(first.trim()) && /^shirts$/i.test(second.trim()))
    ) {
      next[key] = { first: current.first, second: current.second };
      continue;
    }
    next[key] = { first, second };
  }
  return next;
}

export function resolveStorefrontContent(raw: unknown): StorefrontContent {
  const record = asRecord(raw);
  const LEGACY_BEST_SELLER_SKUS: Record<string, string> = {
    "ZM-HAL-001": "ZM-SHO-001",
    "ZM-LUMIE-001": "ZM-SHO-001",
    "ZM-VITC-001": "ZM-SAD-001",
    "ZM-PDRN-001": "ZM-BRI-001",
  };
  const skus = (
    Array.isArray(record.bestSellerSkus)
      ? record.bestSellerSkus.map((item) => String(item).trim().toUpperCase()).filter(Boolean)
      : []
  )
    .map((sku) => LEGACY_BEST_SELLER_SKUS[sku] ?? sku)
    .slice(0, MAX_BEST_SELLERS);
  const bestSellerSkus = skus.length > 0 ? skus : DEFAULT_STOREFRONT_CONTENT.bestSellerSkus;
  const colorSource = Array.isArray(record.bestSellerColors) ? record.bestSellerColors : [];
  const bestSellerColors = bestSellerSkus.map((_, index) => {
    const fallback =
      DEFAULT_STOREFRONT_CONTENT.bestSellerColors[index] ??
      PRODUCT_CARD_COATS[index % PRODUCT_CARD_COATS.length] ??
      "#d0d5d2";
    return resolveHorseCoatColor(asHex(colorSource[index], fallback), fallback);
  });
  const images = asImageMap(record.shopImages, DEFAULT_STOREFRONT_CONTENT.shopImages);
  const colors = asHexMap(record.shopCardColors, DEFAULT_STOREFRONT_CONTENT.shopCardColors);
  const shopCategories = asShopCategories(record.shopCategories, images, colors);
  const shopImages = Object.fromEntries(shopCategories.map((item) => [item.id, item.image]));
  const shopCardColors = Object.fromEntries(shopCategories.map((item) => [item.id, item.color]));
  return {
    heroHeadline: asStoredText(record.heroHeadline, DEFAULT_STOREFRONT_CONTENT.heroHeadline),
    heroSupport: asStoredText(record.heroSupport, DEFAULT_STOREFRONT_CONTENT.heroSupport),
    heroProductSrc: asAssetSrc(record.heroProductSrc, DEFAULT_STOREFRONT_CONTENT.heroProductSrc),
    heroProductAlt: asStoredText(record.heroProductAlt, DEFAULT_STOREFRONT_CONTENT.heroProductAlt),
    heroVideoSrc: asAssetSrc(record.heroVideoSrc, DEFAULT_STOREFRONT_CONTENT.heroVideoSrc),
    heroVideoMobileSrc: asAssetSrc(record.heroVideoMobileSrc, DEFAULT_STOREFRONT_CONTENT.heroVideoMobileSrc),
    heroVideoPosterSrc: asAssetSrc(record.heroVideoPosterSrc, DEFAULT_STOREFRONT_CONTENT.heroVideoPosterSrc),
    brandStoryPrimarySrc: asAssetSrc(record.brandStoryPrimarySrc, DEFAULT_STOREFRONT_CONTENT.brandStoryPrimarySrc),
    brandStorySecondarySrc: asAssetSrc(record.brandStorySecondarySrc, DEFAULT_STOREFRONT_CONTENT.brandStorySecondarySrc),
    brandStoryPortraitSrc: asAssetSrc(record.brandStoryPortraitSrc, DEFAULT_STOREFRONT_CONTENT.brandStoryPortraitSrc),
    brandStoryLead: asStoredText(record.brandStoryLead, DEFAULT_STOREFRONT_CONTENT.brandStoryLead),
    brandStoryMid: asStoredText(record.brandStoryMid, DEFAULT_STOREFRONT_CONTENT.brandStoryMid),
    brandStoryEnd: asStoredText(record.brandStoryEnd, DEFAULT_STOREFRONT_CONTENT.brandStoryEnd),
    productHighlightsImage: asAssetSrc(record.productHighlightsImage, DEFAULT_STOREFRONT_CONTENT.productHighlightsImage),
    productHighlightsAlt: asStoredText(record.productHighlightsAlt, DEFAULT_STOREFRONT_CONTENT.productHighlightsAlt),
    productHighlightsMark: asBrandText(record.productHighlightsMark, DEFAULT_STOREFRONT_CONTENT.productHighlightsMark),
    productHighlightsLead: asBrandText(record.productHighlightsLead, DEFAULT_STOREFRONT_CONTENT.productHighlightsLead),
    productHighlightsCards: asProductHighlightsCards(record.productHighlightsCards),
    productHighlightsFloats: { ...DEFAULT_STOREFRONT_CONTENT.productHighlightsFloats },
    productHighlightsBackdropMode: asHeroBackdropMode(
      record.productHighlightsBackdropMode,
      DEFAULT_STOREFRONT_CONTENT.productHighlightsBackdropMode,
    ),
    productHighlightsStageColor: asHex(
      record.productHighlightsStageColor,
      DEFAULT_STOREFRONT_CONTENT.productHighlightsStageColor,
    ),
    productHighlightsBackdropSrc: asAssetSrc(
      record.productHighlightsBackdropSrc,
      DEFAULT_STOREFRONT_CONTENT.productHighlightsBackdropSrc,
    ),
    productHighlightsBackdropPosterSrc: asAssetSrc(
      record.productHighlightsBackdropPosterSrc,
      DEFAULT_STOREFRONT_CONTENT.productHighlightsBackdropPosterSrc,
    ),
    productHighlightsBackdropMobileSrc: asAssetSrc(
      record.productHighlightsBackdropMobileSrc,
      DEFAULT_STOREFRONT_CONTENT.productHighlightsBackdropMobileSrc,
    ),
    productHighlightsBackdropMobilePosterSrc: asAssetSrc(
      record.productHighlightsBackdropMobilePosterSrc,
      DEFAULT_STOREFRONT_CONTENT.productHighlightsBackdropMobilePosterSrc,
    ),
    glowStatsImage: asAssetSrc(record.glowStatsImage, DEFAULT_STOREFRONT_CONTENT.glowStatsImage),
    faqImage: asAssetSrc(record.faqImage, DEFAULT_STOREFRONT_CONTENT.faqImage),
    faqImageAlt: asStoredText(record.faqImageAlt, DEFAULT_STOREFRONT_CONTENT.faqImageAlt),
    faqItems: asFaqItems(record.faqItems),
    features: asFeatures(record.features),
    footerStatementLead: asBrandText(record.footerStatementLead, DEFAULT_STOREFRONT_CONTENT.footerStatementLead),
    footerStatementEnd: asBrandText(record.footerStatementEnd, DEFAULT_STOREFRONT_CONTENT.footerStatementEnd),
    socialFacebook: asStoredText(record.socialFacebook, DEFAULT_STOREFRONT_CONTENT.socialFacebook),
    socialInstagram: asStoredText(record.socialInstagram, DEFAULT_STOREFRONT_CONTENT.socialInstagram),
    socialPinterest: asStoredText(record.socialPinterest, DEFAULT_STOREFRONT_CONTENT.socialPinterest),
    aboutCopy: asBrandText(record.aboutCopy, DEFAULT_STOREFRONT_CONTENT.aboutCopy),
    contactLead: asStoredText(record.contactLead, DEFAULT_STOREFRONT_CONTENT.contactLead),
    supportPhone: asStoredText(record.supportPhone, DEFAULT_STOREFRONT_CONTENT.supportPhone),
    authLoginSrc: asAssetSrc(record.authLoginSrc, DEFAULT_STOREFRONT_CONTENT.authLoginSrc),
    authRegisterSrc: asAssetSrc(record.authRegisterSrc, DEFAULT_STOREFRONT_CONTENT.authRegisterSrc),
    authAdminSrc: asAssetSrc(record.authAdminSrc, DEFAULT_STOREFRONT_CONTENT.authAdminSrc),
    shopImages,
    shopCardColors,
    shopCategories,
    navLinks: asNavLinks(record.navLinks),
    megaMenus: asMegaMenus(record.megaMenus),
    customTack: asCustomTack(record.customTack),
    disciplinesSection: asDisciplinesSection(record.disciplinesSection),
    riderGallery: asRiderGallery(record.riderGallery),
    collectionImages: asImageMap(record.collectionImages, DEFAULT_STOREFRONT_CONTENT.collectionImages),
    collectionImagePosters: asImageMap(
      record.collectionImagePosters,
      DEFAULT_STOREFRONT_CONTENT.collectionImagePosters,
    ),
    collectionTitles: asCollectionTitles(record.collectionTitles),
    collectionSeo: asCollectionSeo(record.collectionSeo),
    matchingLooks: asMatchingLooks(record.matchingLooks),
    bestSellerSkus,
    bestSellerColors,
    heroBackdropMode: asHeroBackdropMode(record.heroBackdropMode, DEFAULT_STOREFRONT_CONTENT.heroBackdropMode),
    heroStageColor: asHex(record.heroStageColor, DEFAULT_STOREFRONT_CONTENT.heroStageColor),
    heroBackdropSrc: asAssetSrc(record.heroBackdropSrc, DEFAULT_STOREFRONT_CONTENT.heroBackdropSrc),
    heroBackdropPosterSrc: asAssetSrc(
      record.heroBackdropPosterSrc,
      DEFAULT_STOREFRONT_CONTENT.heroBackdropPosterSrc,
    ),
    heroBackdropMobileSrc: asAssetSrc(
      record.heroBackdropMobileSrc,
      DEFAULT_STOREFRONT_CONTENT.heroBackdropMobileSrc,
    ),
    heroBackdropMobilePosterSrc: asAssetSrc(
      record.heroBackdropMobilePosterSrc,
      DEFAULT_STOREFRONT_CONTENT.heroBackdropMobilePosterSrc,
    ),
    productCardColors: asHexList(record.productCardColors, DEFAULT_STOREFRONT_CONTENT.productCardColors),
  };
}

export function resolveNavImages(content: StorefrontContent): Record<string, { src: string; tone: "blush" | "mint" }> {
  const next: Record<string, { src: string; tone: "blush" | "mint" }> = {};
  const olive = DEFAULT_STOREFRONT_THEME.mint.toLowerCase();

  const put = (key: string, src: string, color?: string) => {
    if (!key || !src || next[key]?.src) {
      return;
    }
    const toneColor = (color || DEFAULT_STOREFRONT_THEME.blush).toLowerCase();
    next[key] = { src, tone: toneColor === olive ? "mint" : "blush" };
  };

  for (const link of content.navLinks) {
    const slug = link.path.replace(/^\/collections\//, "").replace(/^\//, "");
    const category = content.shopCategories.find((item) => item.id === slug || item.href === link.path);
    const src = category?.image || content.shopImages[slug] || content.collectionImages[slug] || "";
    put(link.id, src, category?.color || content.shopCardColors[slug]);
  }
  for (const category of content.shopCategories) {
    put(category.id, category.image, category.color);
  }
  for (const [slug, src] of Object.entries(content.shopImages)) {
    put(slug, src, content.shopCardColors[slug]);
  }
  for (const [slug, src] of Object.entries(content.collectionImages)) {
    put(slug, src);
  }
  return next;
}
