import type { PoolClient } from "pg";

import { query } from "@/server/database/query";
import type { ProductVariant } from "@/types/product";

type VariantRow = { product_id: string; size: string; color: string; stock: number };
type Choice = { readonly size: string | null; readonly color: string | null };

/**
 * Stock per size/colour. Callers of the write methods hold the product row lock, so all changes to one
 * product's combinations are serialised and need no locking order of their own.
 */
export class ProductVariantRepository {
  async listByProducts(ids: readonly string[], client?: PoolClient): Promise<Map<string, ProductVariant[]>> {
    const result = await query<VariantRow>(
      `SELECT product_id, size, color, stock FROM product_variant WHERE product_id = ANY($1::uuid[]) ORDER BY size, color`,
      [ids],
      client,
    );
    const byProduct = new Map<string, ProductVariant[]>();
    for (const row of result.rows) {
      const list = byProduct.get(row.product_id) ?? [];
      list.push({ size: row.size || null, color: row.color || null, stock: row.stock });
      byProduct.set(row.product_id, list);
    }
    return byProduct;
  }

  /** Current combinations of one product; empty when it keeps a single stock number. */
  async list(productId: string, client: PoolClient): Promise<ProductVariant[]> {
    return (await this.listByProducts([productId], client)).get(productId) ?? [];
  }

  async replace(productId: string, variants: readonly ProductVariant[], client: PoolClient): Promise<void> {
    await query(`DELETE FROM product_variant WHERE product_id = $1`, [productId], client);
    if (variants.length > 0) {
      await query(
        `INSERT INTO product_variant (product_id, size, color, stock)
         SELECT $1, * FROM unnest($2::text[], $3::text[], $4::int[])`,
        [
          productId,
          variants.map((variant) => variant.size ?? ""),
          variants.map((variant) => variant.color ?? ""),
          variants.map((variant) => variant.stock),
        ],
        client,
      );
    }
  }

  /** `delta` is negative for a sale. Returns false when the combination is missing or too low. */
  async move(productId: string, choice: Choice, delta: number, client: PoolClient): Promise<boolean> {
    const result = await query(
      `UPDATE product_variant SET stock = stock + $4
       WHERE product_id = $1 AND size = $2 AND color = $3 AND stock + $4 >= 0`,
      [productId, choice.size ?? "", choice.color ?? "", delta],
      client,
    );
    return (result.rowCount ?? 0) > 0;
  }

  /** `delta` is negative when the owner has dealt with returned units; never goes below zero. */
  async moveUnassigned(productId: string, delta: number, client: PoolClient): Promise<void> {
    await query(
      `UPDATE product SET unassigned_stock = GREATEST(0, unassigned_stock + $2) WHERE id = $1`,
      [productId, delta],
      client,
    );
  }
}

export const productVariantRepository = new ProductVariantRepository();
