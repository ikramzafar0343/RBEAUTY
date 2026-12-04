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
  "Pro clippers, shears, styling products and station kits for barbers across Pakistan.";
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
    cta: "Shop Clippers & Trimmers",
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
    cta: "Shop Shears & Scissors",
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
    cta: "Shop Styling Products",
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
    cta: "Shop Tools & Accessories",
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
    cta: "Explore Barber Kits",
  },
] as const;

export const SHOP_RANGE_TRUST = [
  { id: "natural", title: "Pro-Ready Gear", detail: "Tools and products built for real chair work.", icon: "leather" },
  { id: "cruelty", title: "Barber Kits", detail: "Station-ready sets, curated together.", icon: "stitch" },
  { id: "tested", title: "Cash on Delivery", detail: "Pay when your order arrives.", icon: "shield" },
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
export const GLOW_STATS_IMAGE = RBEAUTY.glow;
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
    description: "Clear product specs, cash on delivery, and delivery across Pakistan.",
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
      "RBEAUTY offers clippers and trimmers, shears and scissors, styling products, tools and accessories, and curated barber kits for professionals and serious groomers in Pakistan.",
  },
  {
    id: "matching-pairs",
    question: "What are Barber Kits?",
    answer:
      "Barber Kits are curated combinations of tools and products designed to help you set up or restock a station. Available items and inclusions are shown on each kit page.",
  },
  {
    id: "buy-separately",
    question: "Can I buy items separately?",
    answer:
      "Yes. Browse each category for individual clippers, shears, products and accessories. Where a kit is sold as one product, its page shows how it is purchased.",
  },
  {
    id: "size",
    question: "How do I choose the right option?",
    answer:
      "Check blade, size and specification details on each product page. Contact us on WhatsApp if you need help matching gear to your workflow.",
  },
  {
    id: "availability",
    question: "How can I check product availability?",
    answer:
      "Available options and stock status are displayed on each product page and may change as items sell.",
  },
  {
    id: "delivery",
    question: "Do you deliver across Pakistan?",
    answer:
      "Yes. We deliver across Pakistan. Delivery charges and any free-delivery threshold are shown at checkout. Typical delivery is a few working days depending on your city.",
  },
  {
    id: "payment",
    question: "How do I pay?",
    answer:
      "Payment is cash on delivery. Please keep the order total ready when your parcel arrives.",
  },
  {
    id: "care",
    question: "Where can I find care instructions?",
    answer:
      "Look for materials and care information on the individual product page. Clean and oil tools as recommended for blade and shear longevity.",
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
