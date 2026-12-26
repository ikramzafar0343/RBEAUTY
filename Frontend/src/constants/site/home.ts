import { brandName } from "@/constants/brand";
import { RBEAUTY } from "@/constants/rbeauty-assets";

/** Homepage section copy and imagery. */
export const NAV_ITEMS = [
  { id: "navShop", label: "Shop", path: "/collections/all" },
  { id: "navNew", label: "New Arrivals", path: "/collections/new" },
  { id: "navPairs", label: "Barber Kits", path: "/collections/barber-kits" },
  { id: "navAbout", label: "About", path: "/about-us" },
] as const;

export const SHOP_RANGE_EYEBROW = "EXPLORE RBEAUTY";
export const SHOP_RANGE_TITLE = "Gear Up. Groom Better.";
export const SHOP_RANGE_SUPPORT =
  "Pro clippers, shears, styling products and station kits for barbers across the United States.";
export const SHOP_RANGE_SIGNATURE = "Barber shop essentials. Built for the chair.";

export const SHOP_RANGE_CATEGORIES = [
  {
    id: "clippers-trimmers",
    title: "Clippers & Trimmers",
    description: "Corded and cordless power for fades, bulk and detail work.",
    href: "/collections/clippers-trimmers",
    image: RBEAUTY.clippersTrimmers,
    alt: `${brandName} clippers and trimmers`,
    tone: "blush",
    icon: "stitch",
    cta: "Explore All",
  },
  {
    id: "shears-scissors",
    title: "Shears & Scissors",
    description: "Cutting and thinning shears with control you can trust.",
    href: "/collections/shears-scissors",
    image: RBEAUTY.shearsScissors,
    alt: `${brandName} shears and scissors`,
    tone: "mint",
    icon: "leather",
    cta: "Explore All",
  },
  {
    id: "styling-products",
    title: "Styling Products",
    description: "Pomades, gels, powders and sprays that finish the cut.",
    href: "/collections/styling-products",
    image: RBEAUTY.stylingProducts,
    alt: `${brandName} styling products`,
    tone: "blush",
    icon: "balance",
    cta: "Explore All",
  },
  {
    id: "tools-accessories",
    title: "Tools & Accessories",
    description: "Combs, brushes, capes and station essentials.",
    href: "/collections/tools-accessories",
    image: RBEAUTY.toolsAccessories,
    alt: `${brandName} tools and accessories`,
    tone: "mint",
    icon: "shield",
    cta: "Explore All",
  },
  {
    id: "barber-kits",
    title: "Barber Kits",
    description: "Curated station kits so you gear up in one go.",
    href: "/collections/barber-kits",
    image: RBEAUTY.barberKits,
    alt: `${brandName} barber kits`,
    tone: "blush",
    icon: "stitch",
    cta: "Explore All",
  },
] as const;

export const SHOP_RANGE_TRUST = [
  { id: "natural", title: "Pro-Ready Gear", detail: "Tools and products built for real chair work.", icon: "leather" },
  { id: "cruelty", title: "Barber Kits", detail: "Station-ready sets, curated together.", icon: "stitch" },
  { id: "tested", title: "Easy Checkout", detail: "Every payment option is shown before you order.", icon: "shield" },
  { id: "sustain", title: "Clear Specs", detail: "Materials, care and what's included on every page.", icon: "balance" },
] as const;

export const BEST_SELLERS_CTA = "View Best Sellers";
export const BEST_SELLERS_CTA_HREF = "/best-sellers";
export const BEST_SELLERS_VIEW = "View Product";

export type BestSellerSlot = {
  id: string;
  title: string;
  description: string;
  price: number;
  href: string;
  image: string;
  alt: string;
  tone: string;
  sku: string;
  category: string;
  keywords: string[];
};

/** Empty — do not invent SKUs; homepage uses live best-seller flags / admin SKUs. */
export const BEST_SELLERS: readonly BestSellerSlot[] = [];

export const PRODUCT_HIGHLIGHTS_TITLE = `${brandName} Product`;
export const PRODUCT_HIGHLIGHTS_MARK = "Highlights";
export const PRODUCT_HIGHLIGHTS_IMAGE = RBEAUTY.highlights;
export const PRODUCT_HIGHLIGHTS_ALT = `${brandName} barber gear highlight`;

export const PRODUCT_HIGHLIGHTS = [
  {
    id: "hydrating",
    corner: "tl",
    title: "Built for the Chair",
    description: "Clippers, shears and finishes that hold up through a full day of cuts.",
    icon: "leather",
  },
  {
    id: "cruelty",
    corner: "tr",
    title: "Kits, Sorted",
    description: "Station kits that bundle the gear you need without the guesswork.",
    icon: "stitch",
  },
  {
    id: "aging",
    corner: "bl",
    title: "Sharp Control",
    description: "Blade performance, grip and balance chosen for precision work.",
    icon: "balance",
  },
  {
    id: "soothing",
    corner: "br",
    title: "Specs You Can Trust",
    description: "Clear materials, care and inclusions so you order with confidence.",
    icon: "shield",
  },
] as const;

export const GLOW_STATS_TITLE = "Barber Gear. Ready for the Station.";
export const GLOW_STATS_COPY =
  "Clippers, shears, styling products and kits that earn their place on your station.";
export const GLOW_STATS_CTA = "Shop the Collection";
export const GLOW_STATS_CTA_HREF = "/collections/all";
/** Closing banner is text-on-brand colour only — no photo. */
export const GLOW_STATS_IMAGE = "";
export const GLOW_STATS_ALT = `${brandName} barber collection`;

export const HOME_TESTIMONIALS_BADGE = "Customer reviews";
export const HOME_TESTIMONIALS_HEADLINE = "What customers say";
export const HOME_TESTIMONIALS_RIBBON = "Where Barbers Find Their Edge.";
export const HOME_TESTIMONIALS_RATING = 0;
export const HOME_TESTIMONIALS_COUNT = 0;

export type HomeTestimonial = {
  id: string;
  name: string;
  when: string;
  rating: number;
  initials: string;
  tone: string;
  body: string;
};

/** Empty until verified review records exist — do not invent testimonials. */
export const HOME_TESTIMONIALS: readonly HomeTestimonial[] = [];

export const FEATURES = [
  {
    title: "Built for Barbers",
    description: "Pro tools and products for shop owners, apprentices and serious groomers.",
    icon: "stitch",
  },
  {
    title: "Kits That Work",
    description: "Curated barber kits so you can stock a station without starting from scratch.",
    icon: "leather",
  },
  {
    title: "Shop with Confidence",
    description: "Clear product specs, simple checkout, and delivery across the United States.",
    icon: "shield",
  },
] as const;

export const HOME_FAQ_TITLE_BEFORE = "Your";
export const HOME_FAQ_TITLE_AFTER = "Questions, Answered";
export const HOME_FAQ_IMAGE = RBEAUTY.faq;
export const HOME_FAQ_IMAGE_ALT = `${brandName} collection`;

export const HOME_FAQ = [
  {
    id: "what-sells",
    question: `What does ${brandName} sell?`,
    answer:
      "RBEAUTY offers clippers and trimmers, shears and scissors, styling products, tools and accessories, and curated barber kits for professionals and serious groomers.",
  },
  {
    id: "delivery",
    question: "Where do you deliver?",
    answer:
      "We deliver across the United States: all 50 states and Washington, DC. Delivery charges and any free-delivery threshold are shown at checkout.",
  },
  {
    id: "payment",
    question: "How do I pay?",
    answer:
      "Choose any payment method shown at checkout. The full total, including delivery, is shown before you place your order.",
  },
  {
    id: "contact",
    question: `How can I contact ${brandName}?`,
    answer:
      "Reach us through the Contact page or WhatsApp for questions about orders or products. Guest orders can also be looked up at Order Lookup with your email and order number.",
  },
  {
    id: "tracking",
    question: "How do I track my order?",
    answer:
      "After checkout, look up a guest order at Order Lookup with your email and order number. Signed-in members can also follow status under Account, Orders.",
  },
] as const;
