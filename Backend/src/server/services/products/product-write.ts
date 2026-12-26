import { randomBytes } from "node:crypto";

import { asGlowOverride } from "@/constants/card-glow";
import { DEFAULT_RETURN_POLICY, DISCOUNT_TYPES, PRODUCT_STATUS } from "@/constants/catalog";
import type { CreateProductInput } from "@/schemas/product";
import type { ProductWrite } from "@/server/database/repositories/product/product.repository";
import { resolveStock } from "@/server/services/products/variant-write";
import type { ProductRecord, SerializedProduct } from "@/types/product";

export type ProductFields = { readonly [K in keyof CreateProductInput]?: CreateProductInput[K] | undefined };

export function generateSku(title: string): string {
  const base = title
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
  return `ZM-${base || "ITEM"}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

/** Primary category first. A payload that sends only `category` replaces the list with that one category. */
function productCategories(payload: ProductFields, existing?: ProductRecord): string[] {
  const listed = payload.categories ?? null;
  const primary = payload.category ?? listed?.[0] ?? existing?.category ?? "";
  const rest = listed ?? (payload.category !== undefined ? [] : [...(existing?.categories ?? [])]);
  return [...new Set([primary, ...rest].map((item) => item.trim()).filter(Boolean))];
}

/** Sizes are whatever the admin entered; none is fine (one-size products). */
function resolveSizes(payload: ProductFields, existing: ProductRecord | undefined): string[] {
  return [...new Set((payload.sizes ?? existing?.sizes ?? []).map((size) => size.trim()).filter(Boolean))];
}

/** Merges validated input over the existing record into a full row write. */
export function toProductWrite(payload: ProductFields, slug: string, sku: string, existing?: ProductRecord): ProductWrite {
  const description = payload.description ?? existing?.description;
  const specifications = payload.specifications ?? existing?.specifications;
  const categories = productCategories(payload, existing);
  const price = payload.price ?? existing?.price ?? 0;
  const sizes = resolveSizes(payload, existing);
  const colors = payload.colors ?? existing?.colors ?? [];
  return {
    title: payload.title ?? existing?.title ?? "",
    slug,
    sku,
    category: categories[0] ?? "",
    categories,
    price,
    originalPrice: payload.originalPrice === undefined ? (existing?.originalPrice ?? price) : payload.originalPrice,
    discount: payload.discount ?? existing?.discount ?? 0,
    discountType: payload.discountType ?? existing?.discountType ?? DISCOUNT_TYPES.PERCENTAGE,
    descriptionIntro: description?.intro ?? "",
    descriptionDetail: description?.detail ?? "",
    descriptionHighlights: [...(description?.highlights ?? [])],
    specComposition: specifications?.composition ?? "",
    specCare: specifications?.care ?? "",
    specIncludes: specifications?.includes ?? "",
    returnPolicy: (payload.returnPolicy ?? existing?.returnPolicy ?? DEFAULT_RETURN_POLICY).trim() || DEFAULT_RETURN_POLICY,
    sizes,
    tileColor: payload.tileColor === undefined ? (existing?.tileColor ?? null) : payload.tileColor,
    ...asGlowOverride(
      payload.glowMode ?? existing?.glowMode ?? "default",
      payload.glowColor === undefined ? (existing?.glowColor ?? null) : payload.glowColor,
    ),
    bestSeller: payload.bestSeller ?? existing?.bestSeller ?? false,
    ...resolveStock(payload, { sizes, colors }, existing),
    dismissUnassigned: payload.dismissUnassigned ?? 0,
    status: payload.status ?? existing?.status ?? PRODUCT_STATUS.DRAFT,
    images: (payload.images ?? existing?.images ?? []).map((image, index) => ({
      url: image.url,
      alt: image.alt ?? "",
      order: image.order ?? index,
    })),
    colors: colors.map((color) => ({
      name: color.name,
      hex: color.hex,
      imageUrl: color.imageUrl ?? null,
    })),
  };
}

/** Compact before/after snapshot for the admin audit log. */
export function productAuditSummary(product: ProductRecord | SerializedProduct): Record<string, unknown> {
  return {
    title: product.title,
    sku: product.sku,
    price: product.price,
    discount: product.discount,
    discountType: product.discountType,
    stock: product.stock,
    ...(product.variants.length > 0 ? { variants: product.variants } : {}),
    status: product.status,
    version: product.version,
  };
}
