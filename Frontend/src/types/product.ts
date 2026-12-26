import type { GlowMode } from "@/constants/card-glow";

export type ProductImage = {
  readonly url: string;
  readonly alt: string;
  readonly order: number;
};

export type ProductColor = {
  readonly name: string;
  readonly hex: string;
  /** Photo shown on the product page when the shopper picks this colour. */
  readonly imageUrl: string | null;
};

/** Stock of one size/colour; null when the product has no sizes/no colours. */
export type ProductVariant = {
  readonly size: string | null;
  readonly color: string | null;
  readonly stock: number;
};

export type ProductRecord = {
  readonly id: string;
  readonly title: string;
  readonly slug: string;
  readonly sku: string;
  readonly category: string;
  readonly categories: readonly string[];
  readonly price: number;
  readonly originalPrice: number | null;
  readonly discount: number;
  readonly discountType: string;
  readonly description: {
    readonly intro: string;
    readonly detail: string;
    readonly highlights: string[];
  };
  readonly specifications: {
    readonly composition: string;
    readonly care: string;
    readonly includes: string;
  };
  readonly returnPolicy: string;
  readonly sizes: string[];
  readonly tileColor: string | null;
  /** Card glow override (F6): default → category/store, custom → glowColor, off → none. */
  readonly glowMode: GlowMode;
  readonly glowColor: string | null;
  readonly colors: readonly ProductColor[];
  readonly images: readonly ProductImage[];
  /** Stock per combination, adding up to `stock`; empty when the product keeps a single number. */
  readonly variants: readonly ProductVariant[];
  readonly bestSeller: boolean;
  readonly stock: number;
  /** Returned units whose size/colour no longer exists; not part of `stock`. */
  readonly unassignedStock: number;
  readonly lowStockThreshold: number;
  readonly rating: number;
  readonly reviewCount: number;
  readonly status: string;
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly effectivePrice: number;
};

export type SerializedProduct = ProductRecord & {
  readonly _id: string;
};
