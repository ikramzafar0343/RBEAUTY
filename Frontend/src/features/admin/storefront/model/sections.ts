/**
 * Online Store editor sections, in the order they appear on the homepage, followed by
 * site-wide settings. `selector` is the storefront element the preview scrolls to.
 */
export type EditorSectionId =
  | "hero"
  | "categories"
  | "bestSellers"
  | "whyRbeauty"
  | "customise"
  | "brandStory"
  | "lookbook"
  | "faq"
  | "closing"
  | "footer"
  | "theme"
  | "navigation"
  | "collections"
  | "matchingLooks"
  | "pages"
  | "checkout";

export type EditorSectionIcon =
  | "hero"
  | "grid"
  | "star"
  | "sparkles"
  | "scissors"
  | "book"
  | "images"
  | "help"
  | "flag"
  | "footer"
  | "palette"
  | "menu"
  | "layers"
  | "shirt"
  | "file"
  | "cart";

export type EditorSection = {
  id: EditorSectionId;
  label: string;
  description: string;
  icon: EditorSectionIcon;
  group: "homepage" | "site" | "settings";
  selector?: string;
  /** Path the preview should show for this section (defaults to the homepage). */
  previewPath?: string;
};

export const EDITOR_SECTIONS: readonly EditorSection[] = [
  {
    id: "hero",
    label: "Hero",
    description: "Headline, supporting line and the hero video or cut-out.",
    icon: "hero",
    group: "homepage",
    selector: ".home-hero",
  },
  {
    id: "categories",
    label: "Category cards",
    description: "The shop-by-category tiles under the hero.",
    icon: "grid",
    group: "homepage",
    selector: ".shop-range",
  },
  {
    id: "bestSellers",
    label: "Best sellers",
    description: "The three products featured on the homepage.",
    icon: "star",
    group: "homepage",
    selector: ".best-sellers",
  },
  {
    id: "whyRbeauty",
    label: "Why RBEAUTY",
    description: "The four reasons to shop, and the highlights photo.",
    icon: "sparkles",
    group: "homepage",
    selector: "#why-rbeauty",
  },
  {
    id: "customise",
    label: "Customise band",
    description: "The made-to-order band and its four options.",
    icon: "scissors",
    group: "homepage",
    selector: ".home-custom-tack",
  },
  {
    id: "brandStory",
    label: "Brand story",
    description: "Story photos and the three-part brand statement.",
    icon: "book",
    group: "homepage",
    selector: ".brand-story",
  },
  {
    id: "lookbook",
    label: "Lookbook",
    description: "The RBEAUTY station gallery: photos or short videos.",
    icon: "images",
    group: "homepage",
    selector: ".home-rider-gallery",
  },
  {
    id: "faq",
    label: "FAQ",
    description: "Questions and answers, and the photo beside them.",
    icon: "help",
    group: "homepage",
    selector: ".home-faq",
  },
  {
    id: "closing",
    label: "Closing banner",
    description: "The full-width photo at the end of the homepage.",
    icon: "flag",
    group: "homepage",
    selector: ".glow-stats",
  },
  {
    id: "footer",
    label: "Footer & contact",
    description: "Footer statement, social links and the shop phone.",
    icon: "footer",
    group: "homepage",
    selector: ".site-footer",
  },
  {
    id: "theme",
    label: "Theme colours",
    description: "Brand colours and product card backdrops.",
    icon: "palette",
    group: "site",
  },
  {
    id: "navigation",
    label: "Navigation",
    description: "Header links and the mega-menu cards.",
    icon: "menu",
    group: "site",
    selector: ".site-header",
  },
  {
    id: "collections",
    label: "Collection pages",
    description: "Banner, title and SEO for each collection.",
    icon: "layers",
    group: "site",
    previewPath: "/collections/all",
  },
  {
    id: "matchingLooks",
    label: "Matching looks",
    description: "Curated outfits built from your products.",
    icon: "shirt",
    group: "site",
  },
  {
    id: "pages",
    label: "Pages & sign-in",
    description: "About and contact copy, sign-in page photos.",
    icon: "file",
    group: "site",
  },
  {
    id: "checkout",
    label: "Checkout",
    description: "Currency, shipping fee, free-shipping threshold and tax.",
    icon: "cart",
    group: "settings",
  },
];

export const SECTION_GROUP_LABELS: Record<EditorSection["group"], string> = {
  homepage: "Homepage",
  site: "Across the store",
  settings: "Settings",
};
