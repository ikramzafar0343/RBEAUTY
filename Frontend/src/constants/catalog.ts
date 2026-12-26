export const PRODUCT_CATEGORIES = [
  "new-arrivals",
  "clippers-trimmers",
  "shears-scissors",
  "styling-products",
  "tools-accessories",
  "barber-kits",
] as const;

/** Seed / default taxonomy slugs. Live collections live in `product_category`. */
export type ProductCategory = string;

export const PRODUCT_STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
  ARCHIVED: "archived",
} as const;

export type ProductStatus = (typeof PRODUCT_STATUS)[keyof typeof PRODUCT_STATUS];

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};

export const DISCOUNT_TYPES = {
  PERCENTAGE: "percentage",
  FIXED: "fixed",
} as const;

export type DiscountType = (typeof DISCOUNT_TYPES)[keyof typeof DISCOUNT_TYPES];

export const FRONTEND_TO_BACKEND_CATEGORY: Record<string, string | null> = {
  new: "new-arrivals",
  "new-arrivals": "new-arrivals",
  "clippers-trimmers": "clippers-trimmers",
  "shears-scissors": "shears-scissors",
  "styling-products": "styling-products",
  "tools-accessories": "tools-accessories",
  "barber-kits": "barber-kits",
  // Legacy menswear bookmarks → barber categories
  "coats-blazers": "clippers-trimmers",
  shirts: "shears-scissors",
  trousers: "styling-products",
  shoes: "tools-accessories",
  "matching-pairs": "barber-kits",
  "complete-sets": "barber-kits",
  // Legacy equestrian / beauty bookmarks → shop all
  saddles: null,
  bridles: null,
  halters: null,
  reins: null,
  care: null,
  "engraved-saddles": null,
  "western-saddles": null,
  "crystal-rhinestone": null,
  "studded-leather": null,
  "custom-colors": null,
  personalized: null,
  "tack-accessories": null,
  tack: null,
  serums: null,
  creams: null,
  cleansers: null,
  body: null,
  all: null,
};

export const BACKEND_TO_FRONTEND_CATEGORY: Record<string, string> = {
  "new-arrivals": "new",
  "clippers-trimmers": "clippers-trimmers",
  "shears-scissors": "shears-scissors",
  "styling-products": "styling-products",
  "tools-accessories": "tools-accessories",
  "barber-kits": "barber-kits",
};

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeCategoryFilter(category: string | undefined): string | undefined {
  if (!category || category === "all") {
    return undefined;
  }
  if (Object.prototype.hasOwnProperty.call(FRONTEND_TO_BACKEND_CATEGORY, category)) {
    const mapped = FRONTEND_TO_BACKEND_CATEGORY[category];
    return mapped ?? undefined;
  }
  const slug = category.trim().toLowerCase();
  if (SLUG_PATTERN.test(slug)) {
    return slug;
  }
  return undefined;
}

export function toFrontendCategory(category: string): string {
  return BACKEND_TO_FRONTEND_CATEGORY[category] ?? category;
}

export const CATEGORY_LABELS: Record<string, string> = {
  new: "New Arrivals",
  "new-arrivals": "New Arrivals",
  "clippers-trimmers": "Clippers & Trimmers",
  "shears-scissors": "Shears & Scissors",
  "styling-products": "Styling Products",
  "tools-accessories": "Tools & Accessories",
  "barber-kits": "Barber Kits",
  // Legacy labels for any stored CMS keys
  "coats-blazers": "Clippers & Trimmers",
  shirts: "Shears & Scissors",
  trousers: "Styling Products",
  shoes: "Tools & Accessories",
  "matching-pairs": "Barber Kits",
  all: "Shop All",
};

export function getCategoryPath(category: string): string {
  const slug = toFrontendCategory(category);
  return `/collections/${slug}`;
}

export const PRODUCT_SPECIFICATION_FIELDS = [
  { key: "composition", label: "Materials" },
  { key: "care", label: "Care Instructions" },
  { key: "includes", label: "What's Included" },
] as const;

export const PRODUCT_VOLUME_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL", "Custom"] as const;

export function isCustomSize(size: string | null | undefined): boolean {
  return (size ?? "").trim().toLowerCase() === "custom";
}

type Choice = { readonly size?: string | null | undefined; readonly color?: string | null | undefined };
type VariantProduct = {
  readonly stock: number;
  readonly variants: ReadonlyArray<{ readonly size: string | null; readonly color: string | null; readonly stock: number }>;
};

/** Every size and colour combination a product comes in; empty when it has neither. */
export function variantCombinations(product: {
  readonly sizes: readonly string[];
  readonly colors: ReadonlyArray<{ readonly name: string }>;
}): Array<{ size: string | null; color: string | null }> {
  if (product.sizes.length === 0 && product.colors.length === 0) {
    return [];
  }
  const sizes = product.sizes.length > 0 ? product.sizes : [null];
  const colors = product.colors.length > 0 ? product.colors.map((color) => color.name) : [null];
  return sizes.flatMap((size) => colors.map((color) => ({ size, color })));
}

export function sameChoice(left: Choice, right: Choice): boolean {
  return (left.size || null) === (right.size || null) && (left.color || null) === (right.color || null);
}

/** "M / Black"; empty when the product has no options. */
export function optionLabel(choice: Choice): string {
  return [choice.size, choice.color].filter(Boolean).join(" / ");
}

/** Units left of this size/colour, or of the whole product when it keeps a single stock number. */
export function choiceStock(product: VariantProduct, choice: Choice): number {
  if (product.variants.length === 0) {
    return product.stock;
  }
  return product.variants.find((variant) => sameChoice(variant, choice))?.stock ?? 0;
}

/** Why a size/colour cannot be bought for this product, or null when it can. */
export function variantProblem(
  product: { readonly sizes: readonly string[]; readonly colors: ReadonlyArray<{ readonly name: string }> },
  choice: { readonly size?: string | null | undefined; readonly color?: string | null | undefined },
): string | null {
  if (choice.size ? !product.sizes.includes(choice.size) : product.sizes.length > 0) {
    return choice.size ? `Size ${choice.size} is not available.` : "Choose a size.";
  }
  if (choice.color ? !product.colors.some((color) => color.name === choice.color) : product.colors.length > 0) {
    return choice.color ? `${choice.color} is not available.` : "Choose a color.";
  }
  return null;
}

export const DEFAULT_RETURN_POLICY = `Unused items may be exchanged within 14 days of delivery across Pakistan.
Shipping and return terms follow the published store policies.
Payment is cash on delivery unless otherwise shown at checkout.`;
