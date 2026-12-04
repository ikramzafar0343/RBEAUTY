import { brandName } from "@/constants/brand";
import { RBEAUTY } from "@/constants/rbeauty-assets";

/** Footer, collection heroes/rituals and auth/info imagery. */
export const FOOTER_SOCIAL = [
  { id: "facebook", label: "Facebook", href: "https://facebook.com/rbeauty", icon: "facebook" },
  { id: "instagram", label: "Instagram", href: "https://instagram.com/rbeauty", icon: "instagram" },
  { id: "pinterest", label: "Pinterest", href: "https://pinterest.com/rbeauty", icon: "pinterest" },
] as const;

export const FOOTER_NAV = [
  {
    id: "shop",
    title: "Shop",
    links: [
      { label: "Shop All", href: "/collections/all" },
      { label: "Clippers & Trimmers", href: "/collections/clippers-trimmers" },
      { label: "Shears & Scissors", href: "/collections/shears-scissors" },
      { label: "Styling Products", href: "/collections/styling-products" },
      { label: "Tools & Accessories", href: "/collections/tools-accessories" },
      { label: "Barber Kits", href: "/collections/barber-kits" },
    ],
  },
  {
    id: "help",
    title: "Help",
    links: [
      { label: "Contact", href: "/contact" },
      { label: "Size Guide", href: "/size-guide" },
      { label: "Shipping & Delivery", href: "/shipping" },
      { label: "Returns & Exchanges", href: "/returns" },
      { label: "FAQs", href: "/faq" },
      { label: "Track order", href: "/orders/lookup" },
    ],
  },
  {
    id: "about",
    title: "About",
    links: [
      { label: "Our Story", href: "/about-us" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms & Conditions", href: "/terms" },
    ],
  },
] as const;

export const COLLECTION_HEROES: Record<
  string,
  {
    first: string;
    second: string;
    image: string;
    alt: string;
    tone: "mint" | "blush" | "olive";
    intro: string;
    metaTitle: string;
    metaDescription: string;
  }
> = {
  all: {
    first: "The",
    second: "Collection",
    image: RBEAUTY.collection,
    alt: `${brandName} collection`,
    tone: "mint",
    intro:
      "Discover clippers, shears, styling products, tools and barber kits — gear up and groom better.",
    metaTitle: `Shop Barber Tools & Products in Pakistan | ${brandName}`,
    metaDescription: `Shop barber shop essentials at ${brandName}. Explore clippers, shears, styling products, tools and kits.`,
  },
  new: {
    first: "New",
    second: "Arrivals",
    image: RBEAUTY.newArrivals,
    alt: `${brandName} new arrivals`,
    tone: "olive",
    intro: "Explore the latest tools and products added to the RBEAUTY station lineup.",
    metaTitle: `New Arrivals | ${brandName}`,
    metaDescription: `Shop new barber gear at ${brandName}. Fresh clippers, shears, styling products and kits in Pakistan.`,
  },
  "clippers-trimmers": {
    first: "Clippers &",
    second: "Trimmers",
    image: RBEAUTY.clippersTrimmers,
    alt: `${brandName} clippers and trimmers`,
    tone: "olive",
    intro:
      "Power through fades, bulk removal and detail work. Explore RBEAUTY clippers and trimmers built for the chair.",
    metaTitle: `Clippers & Trimmers in Pakistan | ${brandName}`,
    metaDescription:
      "Shop RBEAUTY clippers and trimmers in Pakistan. Pro power tools for barbers and serious groomers.",
  },
  "shears-scissors": {
    first: "Shears &",
    second: "Scissors",
    image: RBEAUTY.shearsScissors,
    alt: `${brandName} shears and scissors`,
    tone: "mint",
    intro:
      "Cut with control. Explore cutting shears, thinning shears and razors ready for precision work.",
    metaTitle: `Shears & Scissors in Pakistan | ${brandName}`,
    metaDescription:
      "Shop shears and scissors from RBEAUTY in Pakistan. Precision cutting tools for barbers.",
  },
  "styling-products": {
    first: "Styling",
    second: "Products",
    image: RBEAUTY.stylingProducts,
    alt: `${brandName} styling products`,
    tone: "olive",
    intro:
      "Finish every cut with hold and texture. Discover pomades, gels, powders, sprays and clays.",
    metaTitle: `Styling Products for Barbers | ${brandName}`,
    metaDescription:
      "Shop styling products at RBEAUTY in Pakistan. Pomades, gels, powders and sprays for the finish.",
  },
  "tools-accessories": {
    first: "Tools &",
    second: "Accessories",
    image: RBEAUTY.toolsAccessories,
    alt: `${brandName} tools and accessories`,
    tone: "mint",
    intro:
      "Stock the station. Combs, brushes, capes, bottles and sanitizers that keep every cut clean.",
    metaTitle: `Barber Tools & Accessories | ${brandName}`,
    metaDescription:
      "Discover barber tools and accessories at RBEAUTY in Pakistan. Capes, combs, brushes and more.",
  },
  "barber-kits": {
    first: "Barber",
    second: "Kits",
    image: RBEAUTY.barberKits,
    alt: `${brandName} barber kits`,
    tone: "olive",
    intro:
      "Gear up in one go. Browse curated RBEAUTY kits that bundle tools and products for the station.",
    metaTitle: `Barber Kits & Station Sets | ${brandName}`,
    metaDescription:
      "Discover curated barber kits at RBEAUTY in Pakistan. Station-ready sets for pros and apprentices.",
  },
};

export const RITUAL_FEATURE_TITLE = "Gear Made For";
export const RITUAL_FEATURE_MARK = "Pros";

export type RitualIcon = "leather" | "stitch" | "balance" | "shield";

export const RITUAL_FEATURE_NOTES = [
  {
    id: "pure",
    title: "Chair-Ready",
    description: "Tools and products built for real barber shop work.",
    icon: "leather",
  },
  {
    id: "simple",
    title: "Barber Kits",
    description: "Find station sets together instead of starting from scratch.",
    icon: "stitch",
  },
] as const;

export const COLLECTION_RITUALS: Record<
  string,
  {
    title: string;
    mark: string;
    notes: readonly [{ title: string; description: string; icon: RitualIcon }, { title: string; description: string; icon: RitualIcon }];
  }
> = {
  all: {
    title: RITUAL_FEATURE_TITLE,
    mark: RITUAL_FEATURE_MARK,
    notes: RITUAL_FEATURE_NOTES,
  },
  new: {
    title: "Fresh Gear For",
    mark: "Now",
    notes: [
      { title: "New Additions", description: "The latest tools and products on the station.", icon: "stitch" },
      { title: "Pro Confidence", description: "Gear that keeps up with a full day of cuts.", icon: "leather" },
    ],
  },
  "clippers-trimmers": {
    title: "Power Made For",
    mark: "Fades",
    notes: [
      { title: "Sharp Power", description: "Clippers and trimmers for bulk, fades and detail.", icon: "stitch" },
      { title: "All-Day Ready", description: "Built to hold up through busy chair schedules.", icon: "leather" },
    ],
  },
  "shears-scissors": {
    title: "Shears Made For",
    mark: "Precision",
    notes: [
      { title: "Clean Lines", description: "Cutting and thinning shears with trusted control.", icon: "leather" },
      { title: "Chair Control", description: "Balance and edge for everyday cutting work.", icon: "stitch" },
    ],
  },
  "styling-products": {
    title: "Finish Made For",
    mark: "Hold",
    notes: [
      { title: "Solid Finish", description: "Pomades, gels and powders that lock the look.", icon: "balance" },
      { title: "Texture Ready", description: "Products that complete every cut.", icon: "leather" },
    ],
  },
  "tools-accessories": {
    title: "Tools Made For",
    mark: "Stations",
    notes: [
      { title: "Station Essentials", description: "Combs, brushes, capes and sanitizers.", icon: "shield" },
      { title: "Clean Workflow", description: "Accessories that keep every cut sharp and tidy.", icon: "leather" },
    ],
  },
  "barber-kits": {
    title: "Kits Made For",
    mark: "Pros",
    notes: [
      { title: "Better Together", description: "Curated kits without the guesswork.", icon: "shield" },
      { title: "Still Your Choice", description: "Pick the kit that matches your station.", icon: "stitch" },
    ],
  },
};

export const AUTH_BANNERS = {
  login: { src: RBEAUTY.authLogin, alt: `${brandName} collection` },
  register: { src: RBEAUTY.authRegister, alt: `${brandName} collection` },
  adminLogin: { src: RBEAUTY.highlights, alt: `${brandName} collection` },
} as const;

export const INFO_STILLS = {
  about: { src: RBEAUTY.about, alt: `${brandName} collection` },
  contact: { src: RBEAUTY.contact, alt: `${brandName} collection` },
} as const;
