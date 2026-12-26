import type { GlowMode } from "@/constants/card-glow";
import {
  BACKEND_TO_FRONTEND_CATEGORY,
  CATEGORY_LABELS,
  DEFAULT_RETURN_POLICY,
  DISCOUNT_TYPES,
  type DiscountType,
  PRODUCT_CATEGORIES,
  PRODUCT_STATUS,
  type ProductCategory,
  type ProductStatus,
} from "@/constants/catalog";
import type { SerializedProduct } from "@/types/product";

import { keepsVariantStock, variantPayload, type VariantStockDraft, type VariantStockPayload } from "./variantDraft";

/** A colour variant; `imageUrl` is the photo shown when the shopper picks it. `key` stays the same while the colour is renamed: its saved name, or a new id. */
export type ColorDraft = { key: string; name: string; hex: string; imageUrl: string | null };

/** "Custom" was a placeholder size, not one a shopper can be sent. */
export function isReservedSize(size: string): boolean {
  return size.trim().toLowerCase() === "custom";
}

/** Editable product state. Prices/stock stay strings while typing so inputs never fight the user. */
export type ProductDraft = {
  title: string;
  status: ProductStatus;
  categories: ProductCategory[];
  bestSeller: boolean;
  intro: string;
  detail: string;
  highlights: string[];
  images: Array<{ url: string; alt: string }>;
  tileColor: string;
  glowMode: GlowMode;
  glowColor: string;
  price: string;
  compareAtPrice: string;
  discountType: DiscountType;
  discount: string;
  stock: string;
  variantStock: VariantStockDraft;
  sizes: string[];
  colors: ColorDraft[];
  returnPolicy: string;
};

export type ProductDraftField = keyof ProductDraft;
export type ProductDraftErrors = Partial<Record<ProductDraftField, string>>;

/** Body sent to the products API (create, or update with `version`). */
export type ProductPayload = {
  title: string;
  status: ProductStatus;
  category: ProductCategory;
  categories: ProductCategory[];
  bestSeller: boolean;
  price: number;
  originalPrice: number | null;
  discount: number;
  discountType: DiscountType;
  stock: number;
  variantStock: VariantStockPayload[] | null;
  replacesStock: number;
  dismissUnassigned: number;
  sizes: string[];
  tileColor: string | null;
  glowMode: GlowMode;
  glowColor: string | null;
  colors: Array<Omit<ColorDraft, "key">>;
  images: Array<{ url: string; alt: string; order: number }>;
  description: { intro: string; detail: string; highlights: string[] };
  returnPolicy: string;
};

const HEX = /^#[0-9A-Fa-f]{6}$/;

const CATEGORY_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isCategory(value: string): value is ProductCategory {
  return CATEGORY_SLUG.test(value.trim().toLowerCase());
}

/** The API shows some collections by their storefront name (`new`); the editor works with stored slugs (`new-arrivals`). */
const STORED_CATEGORY = new Map(Object.entries(BACKEND_TO_FRONTEND_CATEGORY).map(([stored, shown]) => [shown, stored]));

function toStoredCategory(slug: string): string {
  const value = slug.trim().toLowerCase();
  return STORED_CATEGORY.get(value) ?? value;
}

function asStatus(value: string): ProductStatus {
  return value === PRODUCT_STATUS.PUBLISHED || value === PRODUCT_STATUS.ARCHIVED ? value : PRODUCT_STATUS.DRAFT;
}

function moneyText(value: number | null): string {
  return value === null || value <= 0 ? "" : String(value);
}

export function draftFromProduct(product: SerializedProduct | null): ProductDraft {
  if (!product) {
    return {
      title: "",
      status: PRODUCT_STATUS.DRAFT,
      categories: [],
      bestSeller: false,
      intro: "",
      detail: "",
      highlights: [],
      images: [],
      tileColor: "",
      glowMode: "default",
      glowColor: "",
      price: "",
      compareAtPrice: "",
      discountType: DISCOUNT_TYPES.PERCENTAGE,
      discount: "",
      stock: "0",
      variantStock: { tracked: false, edits: {}, returnsHandled: false },
      sizes: [],
      colors: [],
      returnPolicy: DEFAULT_RETURN_POLICY,
    };
  }
  const discount = product.discount > 0 ? product.discount : 0;
  return {
    title: product.title,
    status: asStatus(product.status),
    categories: [...new Set([product.category, ...product.categories].map(toStoredCategory))].filter(isCategory),
    bestSeller: product.bestSeller,
    intro: product.description.intro,
    detail: product.description.detail,
    highlights: [...product.description.highlights],
    images: [...product.images].sort((a, b) => a.order - b.order).map((image) => ({ url: image.url, alt: image.alt })),
    tileColor: product.tileColor ?? "",
    glowMode: product.glowMode,
    glowColor: product.glowColor ?? "",
    price: moneyText(product.price),
    // With a discount the API's originalPrice mirrors the regular price; only a separate compare-at is editable.
    compareAtPrice: discount > 0 || product.originalPrice === product.price ? "" : moneyText(product.originalPrice),
    discountType: product.discountType === DISCOUNT_TYPES.FIXED ? DISCOUNT_TYPES.FIXED : DISCOUNT_TYPES.PERCENTAGE,
    discount: discount > 0 ? String(discount) : "",
    stock: String(product.stock),
    variantStock: { tracked: product.variants.length > 0, edits: {}, returnsHandled: false },
    sizes: [...product.sizes],
    colors: product.colors.map((color) => ({ key: color.name, name: color.name, hex: color.hex, imageUrl: color.imageUrl ?? null })),
    returnPolicy: product.returnPolicy || DEFAULT_RETURN_POLICY,
  };
}

function toNumber(value: string): number {
  const parsed = Number(value.trim().replace(/,/g, ""));
  return value.trim() === "" || !Number.isFinite(parsed) ? Number.NaN : parsed;
}

/** The API stores money to the cent and rejects anything finer. */
function toMoney(value: string): number {
  const parsed = toNumber(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : parsed;
}

/** What the shopper pays after the product discount (mirrors the API's pricing rule). */
export function effectivePrice(draft: Pick<ProductDraft, "price" | "discount" | "discountType">): number | null {
  const price = toNumber(draft.price);
  if (!Number.isFinite(price)) {
    return null;
  }
  const discount = toNumber(draft.discount);
  if (!Number.isFinite(discount) || discount <= 0) {
    return price;
  }
  const reduced = draft.discountType === DISCOUNT_TYPES.FIXED ? price - discount : price * (1 - discount / 100);
  return Math.max(0, Math.round(reduced * 100) / 100);
}

export function validateDraft(draft: ProductDraft): ProductDraftErrors {
  const errors: ProductDraftErrors = {};
  const title = draft.title.trim();
  if (title.length < 2) {
    errors.title = "Give the product a name (at least 2 characters).";
  }
  const price = toNumber(draft.price);
  if (!Number.isFinite(price) || price < 0) {
    errors.price = "Enter a price.";
  }
  const compareAt = draft.compareAtPrice.trim() ? toNumber(draft.compareAtPrice) : 0;
  if (!Number.isFinite(compareAt) || compareAt < 0) {
    errors.compareAtPrice = "Enter a valid amount or leave it empty.";
  }
  const discount = draft.discount.trim() ? toNumber(draft.discount) : 0;
  if (!Number.isFinite(discount) || discount < 0) {
    errors.discount = "Enter a valid discount or leave it empty.";
  } else if (draft.discountType === DISCOUNT_TYPES.PERCENTAGE && discount > 100) {
    errors.discount = "A percentage discount can't be more than 100%.";
  } else if (draft.discountType === DISCOUNT_TYPES.FIXED && Number.isFinite(price) && discount > price) {
    errors.discount = "The discount can't be more than the price.";
  }
  const stock = toNumber(draft.stock);
  if (!Number.isInteger(stock) || stock < 0) {
    errors.stock = "Stock must be a whole number, 0 or more.";
  }
  if (draft.categories.length === 0) {
    errors.categories = "Pick at least one collection.";
  }
  if (draft.sizes.some(isReservedSize)) {
    errors.sizes = "“Custom” isn't a size. Enter the real sizes you sell.";
  }
  if (draft.tileColor && !HEX.test(draft.tileColor)) {
    errors.tileColor = "Use a hex colour like #e9e4dc.";
  }
  if (draft.glowMode === "custom" && !HEX.test(draft.glowColor)) {
    errors.glowColor = "Pick a glow colour like #111111.";
  }
  if (draft.colors.some((color) => !color.name.trim() || !HEX.test(color.hex))) {
    errors.colors = "Every colour needs a name and a hex value like #1f2a44.";
  }
  if (keepsVariantStock(draft) && new Set(draft.colors.map((color) => color.name.trim())).size < draft.colors.length) {
    errors.colors = "Give every colour its own name to count its stock.";
  }
  if (draft.status === PRODUCT_STATUS.PUBLISHED && draft.images.length === 0) {
    errors.images = "Add at least one photo before publishing.";
  }
  return errors;
}

/** `product` is the saved copy the draft started from. */
export function draftToPayload(draft: ProductDraft, product: SerializedProduct | null): ProductPayload {
  const price = toMoney(draft.price);
  const discount = draft.discount.trim() ? toMoney(draft.discount) : 0;
  const compareAt = draft.compareAtPrice.trim() ? toMoney(draft.compareAtPrice) : 0;
  const [category = PRODUCT_CATEGORIES[0]] = draft.categories;
  const detail = draft.detail.trim();
  return {
    title: draft.title.trim(),
    status: draft.status,
    category,
    categories: draft.categories,
    bestSeller: draft.bestSeller,
    price,
    // Storefront shows originalPrice struck through when it is above what the shopper pays.
    originalPrice: discount > 0 ? price : compareAt > price ? compareAt : null,
    discount,
    discountType: draft.discountType,
    ...variantPayload(draft, product),
    sizes: draft.sizes,
    tileColor: draft.tileColor || null,
    glowMode: draft.glowMode,
    glowColor: draft.glowMode === "custom" ? draft.glowColor : null,
    colors: draft.colors.map((color) => ({ name: color.name.trim(), hex: color.hex, imageUrl: color.imageUrl })),
    images: draft.images.map((image, order) => ({ url: image.url, alt: image.alt.trim(), order })),
    description: {
      intro: draft.intro.trim() || detail.slice(0, 180).trim(),
      detail,
      highlights: draft.highlights.map((line) => line.trim()).filter(Boolean),
    },
    returnPolicy: draft.returnPolicy.trim() || DEFAULT_RETURN_POLICY,
  };
}

/** Set one field; pass an updater when the new value depends on the latest state (e.g. after an upload). */
export type UpdateDraft = <K extends ProductDraftField>(
  field: K,
  value: ProductDraft[K] | ((current: ProductDraft[K]) => ProductDraft[K]),
) => void;

/** `inactive`: switched off in the store; offered only while the product is still in it. */
export type CategoryOption = { slug: string; label: string; inactive?: boolean | undefined };

/** Active collections, plus the ones this product is already in although they are switched off. */
export function categoryOptionsFor(
  categories: ReadonlyArray<{ slug: string; label: string; isActive: boolean }>,
  assigned: readonly string[],
): CategoryOption[] {
  const known = new Set(categories.map((item) => item.slug));
  return [
    ...categories
      .filter((item) => item.isActive || assigned.includes(item.slug))
      .map((item) => ({ slug: item.slug, label: item.label, inactive: !item.isActive })),
    // Roles without access to the full collection list still see what is assigned.
    ...assigned.filter((slug) => !known.has(slug)).map((slug) => ({ slug, label: CATEGORY_LABELS[slug] ?? slug, inactive: true })),
  ];
}

/** Props every product editor section receives. */
export type ProductSectionProps = {
  draft: ProductDraft;
  errors: ProductDraftErrors;
  update: UpdateDraft;
  categoryOptions?: readonly CategoryOption[] | undefined;
};

/** Sections with photo uploads report how many are running, so a save can wait for them. */
export type UploadTracker = { onUploadStart: (count: number) => void; onUploadEnd: () => void };
