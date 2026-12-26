import { brandStoryEnd, brandStoryLead, brandStoryMid, brandStoryPortraitSrc, brandStoryPrimarySrc, brandStorySecondarySrc, footerStatementEnd, footerStatementLead, heroHeadline, heroProductAlt, heroProductSrc, heroSupport, heroVideoMobileSrc, heroVideoPosterSrc, heroVideoSrc } from "@/constants/brand";
import { DEFAULT_STORE_CARD_GLOW } from "@/constants/card-glow";
import { RBEAUTY } from "@/constants/rbeauty-assets";
import { AUTH_BANNERS, BEST_SELLERS, COLLECTION_HEROES, FEATURES, FOOTER_SOCIAL, GLOW_STATS_IMAGE, HOME_FAQ, HOME_FAQ_IMAGE, HOME_FAQ_IMAGE_ALT, NAV_ITEMS, PRODUCT_HIGHLIGHTS, PRODUCT_HIGHLIGHTS_ALT, PRODUCT_HIGHLIGHTS_IMAGE, SHOP_RANGE_CATEGORIES, SUPPORT_EMAIL, SUPPORT_PHONE_LOCAL } from "@/constants/site";
import { categoryCardColor, DEFAULT_STOREFRONT_THEME, PRODUCT_CARD_COATS } from "@/constants/storefront/palette";
import type { MegaMenuId, StorefrontContent, StorefrontCustomTack, StorefrontDisciplinesSection, StorefrontMegaMenu, StorefrontNavLink, StorefrontRiderGallery, StorefrontShopCategory } from "@/constants/storefront/types";

/** Default storefront content used before (and as fallback for) CMS edits. */
export const DEFAULT_NAV_LINKS: StorefrontNavLink[] = NAV_ITEMS.map((item) => ({
  id: item.id,
  label: item.label,
  path: item.path,
  hidden: false,
}));

export const STALE_NAV_IDS = new Set([
  "navAll",
  "navSaddles",
  "navBridles",
  "navReins",
  "navCare",
  "navHalters",
  "navCustom",
  "navDisciplines",
  "navBestSellers",
  "navCraftsmanship",
  "navCoats",
  "navShirts",
  "navTrousers",
  "navShoes",
]);

export const DEFAULT_SHOP_CATEGORIES: StorefrontShopCategory[] = SHOP_RANGE_CATEGORIES.map((item, index) => ({
  id: item.id,
  title: item.title,
  description: item.description,
  href: item.href,
  image: item.image,
  alt: item.alt,
  icon: item.icon,
  color: categoryCardColor(index),
  hidden: false,
}));

export const DEFAULT_MEGA_MENUS: Record<MegaMenuId, StorefrontMegaMenu> = {
  navShop: {
    headline: "Where barbers find their edge",
    cards: [
      {
        id: "mega-shop-new",
        label: "New Arrivals",
        href: "/collections/new",
        image: RBEAUTY.look01,
      },
      {
        id: "mega-shop-clippers-trimmers",
        label: "Clippers & Trimmers",
        href: "/collections/clippers-trimmers",
        image: RBEAUTY.look02,
      },
      {
        id: "mega-shop-shears-scissors",
        label: "Shears & Scissors",
        href: "/collections/shears-scissors",
        image: RBEAUTY.look03,
      },
      {
        id: "mega-shop-styling-products",
        label: "Styling Products",
        href: "/collections/styling-products",
        image: RBEAUTY.look04,
      },
      {
        id: "mega-shop-tools-accessories",
        label: "Tools & Accessories",
        href: "/collections/tools-accessories",
        image: RBEAUTY.look05,
      },
      {
        id: "mega-shop-barber-kits",
        label: "Barber Kits",
        href: "/collections/barber-kits",
        image: RBEAUTY.look06,
      },
      {
        id: "mega-shop-all",
        label: "Shop All",
        href: "/collections/all",
        image: RBEAUTY.storyPrimary,
      },
      {
        id: "mega-shop-best-sellers",
        label: "Best Sellers",
        href: "/best-sellers",
        image: RBEAUTY.storySecondary,
      },
      {
        id: "mega-shop-about",
        label: "Our Story",
        href: "/about-us",
        image: RBEAUTY.about,
      },
      {
        id: "mega-shop-gear-guide",
        label: "Gear Guide",
        href: "/size-guide",
        image: RBEAUTY.glow,
      },
    ],
  },
  navCustom: { headline: "", cards: [] },
  navDisciplines: { headline: "", cards: [] },
};

/** Homepage customization board — disabled. */
export const DEFAULT_CUSTOM_TACK: StorefrontCustomTack = {
  title: "",
  titleAccent: "",
  lead: "",
  image: "",
  ctaLabel: "",
  ctaHref: "/collections/barber-kits",
  options: [],
};

export const DEFAULT_DISCIPLINES_SECTION: StorefrontDisciplinesSection = {
  title: "",
  titleMark: "",
  support: "",
  ctaLabel: "",
  ctaHref: "/collections/all",
  items: [],
};

export const DEFAULT_RIDER_GALLERY: StorefrontRiderGallery = {
  title: "The RBEAUTY",
  titleMark: "station",
  lead: "Tools on the station, technique in motion and fresh finishes — explore the RBEAUTY barber lookbook.",
  ctaLabel: "Shop Barber Gear",
  ctaHref: "/collections/all",
  items: [
    {
      id: "look-01",
      src: RBEAUTY.look01,
      alt: "RBEAUTY clipper setup at a barber station",
      label: "Clipper Setup",
      href: "/collections/clippers-trimmers",
      tone: "photo",
    },
    {
      id: "look-02",
      src: RBEAUTY.look02,
      alt: "Barber shaping a clean fade with RBEAUTY tools",
      label: "Clean Fade",
      href: "/collections/clippers-trimmers",
      tone: "photo",
    },
    {
      id: "look-03",
      src: RBEAUTY.look03,
      alt: "Precision scissor work using RBEAUTY shears",
      label: "Scissor Work",
      href: "/collections/shears-scissors",
      tone: "photo",
    },
    {
      id: "look-04",
      src: RBEAUTY.look04,
      alt: "RBEAUTY barber tools arranged at a working station",
      label: "Station Essentials",
      href: "/collections/tools-accessories",
      tone: "photo",
    },
    {
      id: "look-05",
      src: RBEAUTY.look05,
      alt: "Finished barber cut styled with RBEAUTY products",
      label: "Fresh Finish",
      href: "/collections/styling-products",
      tone: "photo",
    },
    {
      id: "look-06",
      src: RBEAUTY.look06,
      alt: "Complete RBEAUTY barber kit ready for the chair",
      label: "Full Kit",
      href: "/collections/barber-kits",
      tone: "photo",
    },
  ],
};

export const DEFAULT_STOREFRONT_CONTENT: StorefrontContent = {
  heroHeadline,
  heroSupport,
  heroProductSrc,
  heroProductAlt,
  heroVideoSrc,
  heroVideoMobileSrc,
  heroVideoPosterSrc,
  brandStoryPrimarySrc,
  brandStorySecondarySrc,
  brandStoryPortraitSrc,
  brandStoryLead,
  brandStoryMid,
  brandStoryEnd,
  productHighlightsImage: PRODUCT_HIGHLIGHTS_IMAGE,
  productHighlightsAlt: PRODUCT_HIGHLIGHTS_ALT,
  productHighlightsMark: "Because the gear works harder at the chair.",
  productHighlightsLead:
    "Clippers, shears, styling products and kits chosen for real shop work — dependable on their own, and even better set up together at your station.",
  productHighlightsCards: PRODUCT_HIGHLIGHTS.map((item) => ({
    id: item.id,
    corner: item.corner,
    title: item.title,
    description: item.description,
    icon: item.icon,
  })),
  /** Floating side cutouts disabled for the current barber layout. */
  productHighlightsFloats: {
    seeds: "",
    slice: "",
    leaf: "",
    petal: "",
    droplet: "",
  },
  productHighlightsBackdropMode: "color",
  productHighlightsStageColor: "#ffffff",
  productHighlightsBackdropSrc: "",
  productHighlightsBackdropPosterSrc: "",
  productHighlightsBackdropMobileSrc: "",
  productHighlightsBackdropMobilePosterSrc: "",
  glowStatsImage: GLOW_STATS_IMAGE,
  faqImage: HOME_FAQ_IMAGE,
  faqImageAlt: HOME_FAQ_IMAGE_ALT,
  faqItems: HOME_FAQ.map((item) => ({ id: item.id, question: item.question, answer: item.answer })),
  features: FEATURES.map((item) => ({ title: item.title, description: item.description, icon: item.icon })),
  footerStatementLead,
  footerStatementEnd,
  socialFacebook: FOOTER_SOCIAL.find((item) => item.id === "facebook")?.href ?? "https://facebook.com/rbeauty",
  socialInstagram: FOOTER_SOCIAL.find((item) => item.id === "instagram")?.href ?? "https://instagram.com/rbeauty",
  socialPinterest: FOOTER_SOCIAL.find((item) => item.id === "pinterest")?.href ?? "https://pinterest.com/rbeauty",
  aboutCopy: [
    "RBEAUTY is built around a simple idea: barbers do their best work with dependable tools within easy reach.",
    "",
    "What RBEAUTY Stands For",
    "Every cut depends on control, consistency and the right setup. RBEAUTY helps barbers across the United States find professional tools and products for work at the chair.",
    "Our collection brings together clippers and trimmers, shears and scissors, styling products, tools, accessories and curated barber kits. Whether you are replacing one essential or building a complete station, we want choosing your gear to feel clear and straightforward.",
    "",
    "Built Around the Station",
    "A reliable setup comes down to how every tool supports the next. Clippers handle the foundation, shears refine the shape, and styling products complete the finish.",
    "That is why Barber Kits are part of RBEAUTY: practical combinations that help professionals and apprentices build a station while still choosing the tools that fit their technique.",
    "",
    "A Considered Approach to Barber Gear",
    "We value dependable performance, useful details and products that earn their place in daily service. Our approach is straightforward: make it easier to discover barber supplies you can trust across the United States.",
    "For specifications, compatibility and care, each product page provides the available item-specific information. We believe clarity matters as much as presentation.",
    "",
    "Your craft. Your station. Your edge.",
  ].join("\n"),
  contactLead: `Questions about an order or a product? Email ${SUPPORT_EMAIL} or WhatsApp us — we are here to help.`,
  supportPhone: SUPPORT_PHONE_LOCAL,
  supportAddress: "",
  authLoginSrc: AUTH_BANNERS.login.src,
  authRegisterSrc: AUTH_BANNERS.register.src,
  authAdminSrc: AUTH_BANNERS.adminLogin.src,
  shopCategories: DEFAULT_SHOP_CATEGORIES,
  shopImages: Object.fromEntries(DEFAULT_SHOP_CATEGORIES.map((item) => [item.id, item.image])),
  shopCardColors: Object.fromEntries(DEFAULT_SHOP_CATEGORIES.map((item) => [item.id, item.color])),
  collectionImages: Object.fromEntries(Object.entries(COLLECTION_HEROES).map(([key, value]) => [key, value.image])),
  collectionImagePosters: Object.fromEntries(Object.keys(COLLECTION_HEROES).map((key) => [key, ""])),
  collectionTitles: Object.fromEntries(
    Object.entries(COLLECTION_HEROES).map(([key, value]) => [key, { first: value.first, second: value.second }]),
  ),
  collectionSeo: Object.fromEntries(
    Object.entries(COLLECTION_HEROES).map(([key, value]) => [
      key,
      { intro: value.intro, metaTitle: value.metaTitle, metaDescription: value.metaDescription },
    ]),
  ),
  bestSellerSkus: BEST_SELLERS.map((item) => item.sku),
  bestSellerColors: BEST_SELLERS.map((_, index) => PRODUCT_CARD_COATS[index % PRODUCT_CARD_COATS.length]!),
  heroBackdropMode: "color",
  heroStageColor: DEFAULT_STOREFRONT_THEME.mint,
  heroBackdropSrc: "",
  heroBackdropPosterSrc: "",
  heroBackdropMobileSrc: "",
  heroBackdropMobilePosterSrc: "",
  productCardColors: [...PRODUCT_CARD_COATS],
  cardGlow: DEFAULT_STORE_CARD_GLOW,
  navLinks: DEFAULT_NAV_LINKS,
  megaMenus: DEFAULT_MEGA_MENUS,
  customTack: DEFAULT_CUSTOM_TACK,
  disciplinesSection: DEFAULT_DISCIPLINES_SECTION,
  riderGallery: DEFAULT_RIDER_GALLERY,
  matchingLooks: [],
};
