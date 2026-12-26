import type { PoolClient } from "pg";

import type { GlowMode } from "@/constants/card-glow";
import { majorToMinor, minorToDecimal } from "@/constants/money";
import { query } from "@/server/database/query";
import { PRODUCT_COLUMNS, type ProductSqlRow } from "@/server/database/repositories/product/product.mapper";
import { productQueries } from "@/server/database/repositories/product/product.queries";
import { replaceProductRelations } from "@/server/database/repositories/product/product.relations";
import { productVariantRepository } from "@/server/database/repositories/product/product-variant.repository";
import type { ProductColor, ProductImage, ProductRecord, ProductVariant } from "@/types/product";

export type ProductWrite = {
  title: string;
  slug: string;
  sku: string;
  category: string;
  categories: readonly string[];
  price: number;
  originalPrice: number | null;
  discount: number;
  discountType: string;
  descriptionIntro: string;
  descriptionDetail: string;
  descriptionHighlights: string[];
  specComposition: string;
  specCare: string;
  specIncludes: string;
  returnPolicy: string;
  sizes: string[];
  tileColor: string | null;
  glowMode: GlowMode;
  glowColor: string | null;
  bestSeller: boolean;
  stock: number;
  /** Adds up to `stock`; empty for a single stock number. */
  variants: readonly ProductVariant[];
  dismissUnassigned: number;
  status: string;
  images: readonly ProductImage[];
  colors: readonly ProductColor[];
};

/** Locked pricing snapshot returned by a successful stock reservation. */
export type ReservedProduct = {
  id: string;
  title: string;
  sku: string;
  price: string;
  discount: string;
  discount_type: string;
};

function decimal(value: number): string {
  return minorToDecimal(majorToMinor(value));
}

function writeParams(input: ProductWrite): unknown[] {
  return [
    input.title,
    input.slug,
    input.sku,
    input.category,
    [...input.categories],
    decimal(input.price),
    input.originalPrice === null ? null : decimal(input.originalPrice),
    decimal(input.discount),
    input.discountType,
    input.descriptionIntro,
    input.descriptionDetail,
    input.descriptionHighlights,
    input.specComposition,
    input.specCare,
    input.specIncludes,
    input.returnPolicy,
    input.sizes,
    input.tileColor,
    input.bestSeller,
    input.stock,
    input.status,
    input.glowMode,
    input.glowMode === "custom" ? input.glowColor : null,
  ];
}

async function reload(id: string, client: PoolClient): Promise<ProductRecord> {
  const record = await productQueries.findById(id, client);
  if (!record) {
    throw new Error("Product write could not be reloaded");
  }
  return record;
}

/** Write side of the product feature. Every method runs on the caller's transaction client. */
export class ProductRepository {
  async create(input: ProductWrite, client: PoolClient): Promise<ProductRecord> {
    const inserted = await query<ProductSqlRow>(
      `INSERT INTO product (
         title, slug, sku, category, categories, price, original_price, discount, discount_type,
         description_intro, description_detail, description_highlights,
         spec_composition, spec_care, spec_includes, return_policy, sizes, tile_color,
         best_seller, stock, status, glow_mode, glow_color
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
       RETURNING ${PRODUCT_COLUMNS}`,
      writeParams(input),
      client,
    );
    const row = inserted.rows[0];
    if (!row) {
      throw new Error("Product insert returned no row");
    }
    await replaceProductRelations(row.id, input.images, input.colors, client);
    await productVariantRepository.replace(row.id, input.variants, client);
    return reload(row.id, client);
  }

  /** Compare-and-swap on `version`; returns null when the version is stale or the row is gone. */
  async update(id: string, input: ProductWrite, version: number, client: PoolClient): Promise<ProductRecord | null> {
    const updated = await query<{ id: string }>(
      `UPDATE product SET
         title = $1, slug = $2, sku = $3, category = $4, categories = $5, price = $6, original_price = $7,
         discount = $8, discount_type = $9, description_intro = $10, description_detail = $11,
         description_highlights = $12, spec_composition = $13, spec_care = $14, spec_includes = $15,
         return_policy = $16, sizes = $17, tile_color = $18, best_seller = $19, stock = $20, status = $21,
         glow_mode = $22, glow_color = $23, version = version + 1
       WHERE id = $24 AND deleted_at IS NULL AND version = $25
       RETURNING id`,
      [...writeParams(input), id, version],
      client,
    );
    if (!updated.rows[0]) {
      return null;
    }
    await replaceProductRelations(id, input.images, input.colors, client);
    await productVariantRepository.replace(id, input.variants, client);
    if (input.dismissUnassigned > 0) {
      await productVariantRepository.moveUnassigned(id, -input.dismissUnassigned, client);
    }
    return reload(id, client);
  }

  async softDelete(id: string, client: PoolClient): Promise<boolean> {
    const result = await query(
      `UPDATE product
       SET deleted_at = NOW(), best_seller = FALSE, version = version + 1
       WHERE id = $1 AND deleted_at IS NULL`,
      [id],
      client,
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Atomic conditional decrement (row lock held until commit). Returns the locked pricing
   * snapshot, or null when the product is missing, unpublished or short of stock.
   * `version` guards admin edits only, so selling an item never makes an open product form stale.
   */
  async reserveStock(id: string, quantity: number, client: PoolClient): Promise<ReservedProduct | null> {
    const result = await query<ReservedProduct>(
      `UPDATE product SET stock = stock - $2
       WHERE id = $1 AND deleted_at IS NULL AND status = 'published' AND stock >= $2
       RETURNING id, title, sku, price::text AS price, discount::text AS discount, discount_type`,
      [id, quantity],
      client,
    );
    return result.rows[0] ?? null;
  }

  /** Takes the row lock every stock move holds (also for products archived or deleted since the sale). */
  async lockStock(id: string, client: PoolClient): Promise<void> {
    await query(`SELECT 1 FROM product WHERE id = $1 FOR UPDATE`, [id], client);
  }

  /** Returns stock from a cancelled/deleted order (also for products archived since the sale). */
  async releaseStock(id: string, quantity: number, client: PoolClient): Promise<void> {
    await query(`UPDATE product SET stock = stock + $2 WHERE id = $1`, [id, quantity], client);
  }
}

export const productRepository = new ProductRepository();
