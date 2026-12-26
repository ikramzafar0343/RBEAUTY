/**
 * Public information architecture — RBEAUTY barber shop products.
 * Product grids stay on /collections/*; hubs use HUB_PAGES where needed.
 */

import { brandName } from "@/constants/brand";

export type NavLinkItem = {
  id: string;
  label: string;
  href: string;
};

export type NavGroup = {
  id: string;
  label: string;
  links: NavLinkItem[];
};

export type MainNavItem = {
  id: string;
  label: string;
  href: string;
  children?: never;
  groups?: never;
} | {
  id: string;
  label: string;
  href: string;
  groups: NavGroup[];
  children?: never;
} | {
  id: string;
  label: string;
  href: string;
  children: NavLinkItem[];
  groups?: never;
};

/** Top-level main navigation for desktop + mobile. */
export const MAIN_NAV: MainNavItem[] = [
  {
    id: "navShop",
    label: "Shop",
    href: "/collections/all",
    groups: [
      {
        id: "shop-browse",
        label: "Browse",
        links: [
          { id: "shop-all-link", label: "Shop All", href: "/collections/all" },
          { id: "shop-new", label: "New Arrivals", href: "/collections/new" },
          { id: "shop-pairs", label: "Barber Kits", href: "/collections/barber-kits" },
        ],
      },
      {
        id: "shop-apparel",
        label: "Barber Gear",
        links: [
          { id: "shop-clippers", label: "Clippers & Trimmers", href: "/collections/clippers-trimmers" },
          { id: "shop-shirts", label: "Shears & Scissors", href: "/collections/shears-scissors" },
          { id: "shop-styling", label: "Styling Products", href: "/collections/styling-products" },
          { id: "shop-shoes", label: "Tools & Accessories", href: "/collections/tools-accessories" },
        ],
      },
    ],
  },
  { id: "navNew", label: "New Arrivals", href: "/collections/new" },
  { id: "navPairs", label: "Barber Kits", href: "/collections/barber-kits" },
  { id: "navAbout", label: "About", href: "/about-us" },
];

/** Flat top-level links for CMS / footer compatibility. */
export const NAV_ITEMS = MAIN_NAV.map((item) => ({
  id: item.id,
  label: item.label,
  path: item.href,
}));

/** Desktop mega-menu featured cards (image grid under Shop). */
export type MegaFeaturedCard = {
  id: string;
  label: string;
  href: string;
  /** Lookup key into shopCategories / collectionImages. */
  imageKey: string;
};

export type MegaFeaturedSection = {
  navId: string;
  headline: string;
  cards: MegaFeaturedCard[];
};

export const MEGA_FEATURED: Record<string, MegaFeaturedSection> = {
  navShop: {
    navId: "navShop",
    headline: "Where barbers find their edge",
    cards: [
      {
        id: "mega-shop-new",
        label: "New Arrivals",
        href: "/collections/new",
        imageKey: "new",
      },
      {
        id: "mega-shop-clippers",
        label: "Clippers & Trimmers",
        href: "/collections/clippers-trimmers",
        imageKey: "clippers-trimmers",
      },
      {
        id: "mega-shop-shirts",
        label: "Shears & Scissors",
        href: "/collections/shears-scissors",
        imageKey: "shears-scissors",
      },
      {
        id: "mega-shop-styling",
        label: "Styling Products",
        href: "/collections/styling-products",
        imageKey: "styling-products",
      },
      {
        id: "mega-shop-shoes",
        label: "Tools & Accessories",
        href: "/collections/tools-accessories",
        imageKey: "tools-accessories",
      },
      {
        id: "mega-shop-pairs",
        label: "Barber Kits",
        href: "/collections/barber-kits",
        imageKey: "barber-kits",
      },
      {
        id: "mega-shop-all",
        label: "Shop All",
        href: "/collections/all",
        imageKey: "collection",
      },
      {
        id: "mega-shop-best-sellers",
        label: "Best Sellers",
        href: "/best-sellers",
        imageKey: "highlights",
      },
      {
        id: "mega-shop-about",
        label: "Our Story",
        href: "/about-us",
        imageKey: "about",
      },
      {
        id: "mega-shop-gear-guide",
        label: "Gear Guide",
        href: "/size-guide",
        imageKey: "glow",
      },
    ],
  },
};

export type HubCta = { label: string; href: string };

export type HubPageContent = {
  eyebrow: string;
  title: string;
  lead: string;
  body: string[];
  links: HubCta[];
  primaryCta?: HubCta;
};

export const HUB_PAGES: Record<string, HubPageContent> = {
  craftsmanship: {
    eyebrow: "The RBEAUTY Approach",
    title: "Gear That Earns Its Place on the Station.",
    lead: "Sharp clippers, precise shears, styling products and kits you can trust every day.",
    body: [
      `At ${brandName}, every cut deserves tools with a real edge. Explore clippers, shears, styling products, accessories and barber kits chosen for professionals across the United States.`,
    ],
    links: [
      { label: `About ${brandName}`, href: "/about-us" },
      { label: "Shop the collection", href: "/collections/all" },
      { label: "Barber Kits", href: "/collections/barber-kits" },
    ],
    primaryCta: { label: "Explore the Collection", href: "/collections/all" },
  },
  "size-guide": {
    eyebrow: "Fit & Specs",
    title: "Find the right gear",
    lead: "Check blade, size and specification details on each product page before ordering.",
    body: [
      "When a size or blade chart is available on a product page, compare it with your needs. Contact us if you need help choosing the right tool.",
    ],
    links: [
      { label: "FAQs", href: "/faq" },
      { label: "Contact", href: "/contact" },
      { label: "Shop All", href: "/collections/all" },
    ],
    primaryCta: { label: "Contact for Gear Help", href: "/contact" },
  },
};

export function getHubPage(slug: string): HubPageContent | null {
  return HUB_PAGES[slug] ?? null;
}
