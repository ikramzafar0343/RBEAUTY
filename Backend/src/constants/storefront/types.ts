import type { GlowOverride, StoreCardGlow } from "@/constants/card-glow";

/** Storefront CMS document types and fixed slot ids. */
export type StorefrontTheme = {
  bg: string;
  primary: string;
  secondary: string;
  accent: string;
  mint: string;
  blush: string;
};

export type StorefrontFaqItem = {
  id: string;
  question: string;
  answer: string;
};

export type StorefrontFeature = {
  title: string;
  description: string;
  icon: string;
};

export type StorefrontProductHighlightCorner = "tl" | "tr" | "bl" | "br";

export type StorefrontProductHighlight = {
  id: string;
  corner: StorefrontProductHighlightCorner;
  title: string;
  description: string;
  icon: string;
};

export const PRODUCT_HIGHLIGHT_ICONS = ["leather", "stitch", "balance", "shield"] as const;

export type StorefrontCollectionTitle = {
  first: string;
  second: string;
};

export type StorefrontNavLink = {
  id: string;
  label: string;
  path: string;
  hidden: boolean;
};

export const MEGA_MENU_IDS = ["navShop", "navCustom", "navDisciplines"] as const;
export type MegaMenuId = (typeof MEGA_MENU_IDS)[number];

export type StorefrontMegaCard = {
  id: string;
  label: string;
  href: string;
  image: string;
};

export type StorefrontMegaMenu = {
  headline: string;
  cards: StorefrontMegaCard[];
};

export type StorefrontCustomTackOption = {
  id: string;
  title: string;
  description: string;
  href: string;
};

export type StorefrontCustomTack = {
  title: string;
  titleAccent: string;
  lead: string;
  image: string;
  ctaLabel: string;
  ctaHref: string;
  options: StorefrontCustomTackOption[];
};

export type StorefrontDisciplineItem = {
  id: string;
  title: string;
  description: string;
  href: string;
  cta: string;
};

export type StorefrontDisciplinesSection = {
  title: string;
  titleMark: string;
  support: string;
  ctaLabel: string;
  ctaHref: string;
  items: StorefrontDisciplineItem[];
};

export type StorefrontRiderGalleryTone = "warm" | "mint" | "photo";

export type StorefrontRiderGalleryItem = {
  id: string;
  src: string;
  /** Cover image when `src` is a video. */
  poster?: string;
  alt: string;
  label: string;
  href: string;
  tone: StorefrontRiderGalleryTone;
};

export type StorefrontRiderGallery = {
  title: string;
  titleMark: string;
  lead: string;
  ctaLabel: string;
  ctaHref: string;
  items: StorefrontRiderGalleryItem[];
};

export type StorefrontMatchingLook = {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverSrc: string;
  productIds: string[];
  published: boolean;
  sortOrder: number;
};

export type StorefrontCollectionSeo = {
  intro: string;
  metaTitle: string;
  metaDescription: string;
};

export type StorefrontShopCategory = {
  id: string;
  title: string;
  description: string;
  href: string;
  image: string;
  alt: string;
  icon: string;
  color: string;
  hidden: boolean;
  /** Card glow override from Admin → Collections (F6); omitted = store default. */
  glow?: GlowOverride;
};

export const SHOP_CATEGORY_ICONS = ["leather", "stitch", "balance", "shield"] as const;

/** Orbit slots around the product-highlights hero (CSS modifiers keep legacy ids). */
export const PRODUCT_HIGHLIGHTS_FLOAT_SLOTS = [
  { id: "seeds", label: "Bottom left", size: 96 },
  { id: "slice", label: "Top right", size: 68 },
  { id: "leaf", label: "Top left", size: 80 },
  { id: "petal", label: "Bottom right", size: 72 },
  { id: "droplet", label: "Top center", size: 54 },
] as const;

export type ProductHighlightsFloatId = (typeof PRODUCT_HIGHLIGHTS_FLOAT_SLOTS)[number]["id"];

/** Full-bleed stage behind the hero cut-out / wordmark. */
export type HeroBackdropMode = "color" | "image" | "video";

export const HERO_BACKDROP_MODES = ["color", "image", "video"] as const;

export type StorefrontContent = {
  heroHeadline: string;
  heroSupport: string;
  heroProductSrc: string;
  heroProductAlt: string;
  /** Homepage hero cutout video (MP4/MOV/WEBM). */
  heroVideoSrc: string;
  heroVideoMobileSrc: string;
  heroVideoPosterSrc: string;
  brandStoryPrimarySrc: string;
  brandStorySecondarySrc: string;
  brandStoryPortraitSrc: string;
  brandStoryLead: string;
  brandStoryMid: string;
  brandStoryEnd: string;
  productHighlightsImage: string;
  productHighlightsAlt: string;
  /** Accent line after “Why {brand}?” */
  productHighlightsMark: string;
  productHighlightsLead: string;
  /** Four corner cards around the centerpiece photo. */
  productHighlightsCards: StorefrontProductHighlight[];
  /** Cut-outs that drift around the product-highlights hero. Keys match CSS float modifiers. */
  productHighlightsFloats: Record<ProductHighlightsFloatId, string>;
  /** Why RBEAUTY section backdrop: solid colour, cover image, or looping video. */
  productHighlightsBackdropMode: HeroBackdropMode;
  productHighlightsStageColor: string;
  productHighlightsBackdropSrc: string;
  productHighlightsBackdropPosterSrc: string;
  /** Optional phone backdrop (≤767px); empty falls back to desktop. */
  productHighlightsBackdropMobileSrc: string;
  /** Poster when mobile Why backdrop is a video. */
  productHighlightsBackdropMobilePosterSrc: string;
  glowStatsImage: string;
  faqImage: string;
  faqImageAlt: string;
  faqItems: StorefrontFaqItem[];
  features: StorefrontFeature[];
  footerStatementLead: string;
  footerStatementEnd: string;
  socialFacebook: string;
  socialInstagram: string;
  socialPinterest: string;
  aboutCopy: string;
  contactLead: string;
  /** Shop WhatsApp / contact phone (local or E.164). */
  supportPhone: string;
  /** Postal address shown on the contact page and footer; empty hides the row. */
  supportAddress: string;
  authLoginSrc: string;
  authRegisterSrc: string;
  authAdminSrc: string;
  shopImages: Record<string, string>;
  shopCardColors: Record<string, string>;
  collectionImages: Record<string, string>;
  /** Cover frames for collection hero videos (same keys as collectionImages). */
  collectionImagePosters: Record<string, string>;
  collectionTitles: Record<string, StorefrontCollectionTitle>;
  /** Per-collection intro + SEO (admin-editable). */
  collectionSeo: Record<string, StorefrontCollectionSeo>;
  bestSellerSkus: string[];
  bestSellerColors: string[];
  /** Full-bleed hero stage: solid colour, cover image, or looping video. */
  heroBackdropMode: HeroBackdropMode;
  heroStageColor: string;
  /** Cover image or video behind the cut-out subject (ignored when mode is colour). */
  heroBackdropSrc: string;
  /** Poster frame when `heroBackdropSrc` is a video. */
  heroBackdropPosterSrc: string;
  /** Optional phone backdrop (≤767px); empty falls back to desktop. */
  heroBackdropMobileSrc: string;
  /** Poster when mobile hero backdrop is a video. */
  heroBackdropMobilePosterSrc: string;
  productCardColors: string[];
  /** Store-wide glow behind card photos; products and categories can override it (F6). */
  cardGlow: StoreCardGlow;
  navLinks: StorefrontNavLink[];
  shopCategories: StorefrontShopCategory[];
  megaMenus: Record<MegaMenuId, StorefrontMegaMenu>;
  customTack: StorefrontCustomTack;
  disciplinesSection: StorefrontDisciplinesSection;
  riderGallery: StorefrontRiderGallery;
  /** Curated matching looks — product IDs resolve live on the storefront. */
  matchingLooks: StorefrontMatchingLook[];
};
