import type { PoolClient } from "pg";

import { AppError } from "@/lib/app-error";
import { decodeCursor, encodeCursor, paginate } from "@/server/database/cursor";
import { query } from "@/server/database/query";
import { PRODUCT_COLUMNS, type ProductSqlRow } from "@/server/database/repositories/product/product.mapper";
import { attachProductRelations } from "@/server/database/repositories/product/product.relations";
import type { Pagination } from "@/types/api";
import type { ProductRecord } from "@/types/product";

/** What the shopper pays per unit; mirrors `effectivePriceMinor` in constants/pricing.ts. */
const EFFECTIVE_PRICE = `(CASE
    WHEN discount <= 0 THEN price
    WHEN discount_type = 'fixed' THEN GREATEST(price - discount, 0)
    ELSE price - round(price * LEAST(discount, 100) / 100, 2)
  END)`;

const STOCK_CONDITIONS = {
  "in-stock": "stock > 0",
  "low-stock": "stock > 0 AND stock <= low_stock_threshold",
  "out-of-stock": "stock = 0",
} as const;

export type StockStatus = keyof typeof STOCK_CONDITIONS;

const SORT_COLUMNS = {
  createdAt: "created_at",
  price: EFFECTIVE_PRICE,
  title: "title",
  stock: "stock",
} as const;

export type ProductSort = keyof typeof SORT_COLUMNS;

function slugify(text: string): string {
  return text
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** ILIKE pattern that treats the user's % and _ literally. */
function containsPattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, "\\$&")}%`;
}

async function one(rows: ProductSqlRow[], client?: PoolClient): Promise<ProductRecord | null> {
  if (rows.length === 0) {
    return null;
  }
  const [mapped] = await attachProductRelations(rows, client);
  return mapped ?? null;
}

/** Read side of the product feature (lists, lookups, slug/SKU checks). */
export class ProductQueries {
  async findById(id: string, client?: PoolClient, options: { forUpdate?: boolean } = {}): Promise<ProductRecord | null> {
    const result = await query<ProductSqlRow>(
      `SELECT ${PRODUCT_COLUMNS} FROM product WHERE id = $1 AND deleted_at IS NULL ${options.forUpdate ? "FOR UPDATE" : ""}`,
      [id],
      client,
    );
    return one(result.rows, client);
  }

  async findByIds(ids: string[], client?: PoolClient): Promise<ProductRecord[]> {
    if (ids.length === 0) {
      return [];
    }
    const result = await query<ProductSqlRow>(
      `SELECT ${PRODUCT_COLUMNS} FROM product WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL`,
      [ids],
      client,
    );
    return attachProductRelations(result.rows, client);
  }

  async findBySkus(skus: string[]): Promise<ProductRecord[]> {
    if (skus.length === 0) {
      return [];
    }
    const result = await query<ProductSqlRow>(
      `SELECT ${PRODUCT_COLUMNS} FROM product WHERE sku = ANY($1::text[]) AND deleted_at IS NULL`,
      [skus],
    );
    return attachProductRelations(result.rows);
  }

  async skuExists(sku: string, excludeId: string | null, client: PoolClient): Promise<boolean> {
    const result = await query<{ exists: boolean }>(
      `SELECT EXISTS(
         SELECT 1 FROM product
         WHERE sku = $1 AND deleted_at IS NULL AND ($2::uuid IS NULL OR id <> $2)
       ) AS exists`,
      [sku.toUpperCase().trim(), excludeId],
      client,
    );
    return Boolean(result.rows[0]?.exists);
  }

  async generateUniqueSlug(title: string, excludeId: string | null, client: PoolClient): Promise<string> {
    const base = slugify(title);
    const result = await query<{ slug: string }>(
      `SELECT slug FROM product
       WHERE deleted_at IS NULL
         AND (slug = $1 OR slug LIKE $2)
         AND ($3::uuid IS NULL OR id <> $3)`,
      [base, `${base}-%`, excludeId],
      client,
    );
    const taken = new Set(result.rows.map((row) => row.slug));
    if (!taken.has(base)) {
      return base;
    }
    let counter = 1;
    while (taken.has(`${base}-${counter}`)) {
      counter += 1;
    }
    return `${base}-${counter}`;
  }

  /**
   * Page-number requests return an exact total; cursor requests use keyset pagination on
   * (created_at, id) and skip the COUNT(*). Cursors are only defined for the createdAt sort.
   */
  async findPage(params: {
    page: number;
    limit: number;
    cursor?: string | undefined;
    category?: string | undefined;
    status?: string | undefined;
    bestSeller?: boolean | undefined;
    search?: string | undefined;
    minPrice?: number | undefined;
    maxPrice?: number | undefined;
    stockStatus?: StockStatus | undefined;
    sort: ProductSort;
    order: "ASC" | "DESC";
  }): Promise<{ docs: ProductRecord[]; pagination: Pagination }> {
    const limit = Math.min(Math.max(1, params.limit), 100);
    const page = Math.max(1, params.page);
    const values: unknown[] = [];
    const where = ["deleted_at IS NULL"];
    if (params.status) {
      values.push(params.status);
      where.push(`status = $${values.length}`);
    }
    if (params.category) {
      values.push(params.category);
      where.push(`(category = $${values.length} OR categories @> ARRAY[$${values.length}]::text[])`);
    }
    if (typeof params.bestSeller === "boolean") {
      values.push(params.bestSeller);
      where.push(`best_seller = $${values.length}`);
    }
    if (params.search) {
      values.push(containsPattern(params.search));
      where.push(`(title ILIKE $${values.length} OR sku ILIKE $${values.length})`);
    }
    if (params.minPrice !== undefined) {
      values.push(params.minPrice);
      where.push(`${EFFECTIVE_PRICE} >= $${values.length}::numeric`);
    }
    if (params.maxPrice !== undefined) {
      values.push(params.maxPrice);
      where.push(`${EFFECTIVE_PRICE} <= $${values.length}::numeric`);
    }
    if (params.stockStatus) {
      where.push(STOCK_CONDITIONS[params.stockStatus]);
    }
    const filterValues = [...values];
    const filterWhere = where.join(" AND ");
    if (params.cursor) {
      if (params.sort !== "createdAt") {
        throw AppError.validation([{ field: "cursor", message: "Cursor pagination requires sort=createdAt" }]);
      }
      const decoded = decodeCursor(params.cursor);
      values.push(decoded.createdAtKey, decoded.id);
      const comparator = params.order === "DESC" ? "<" : ">";
      where.push(`(created_at, id) ${comparator} ($${values.length - 1}::timestamptz, $${values.length}::uuid)`);
    }
    const offset = params.cursor ? 0 : (page - 1) * limit;
    values.push(limit + 1, offset);
    const result = await query<ProductSqlRow>(
      `SELECT ${PRODUCT_COLUMNS} FROM product
       WHERE ${where.join(" AND ")}
       ORDER BY ${SORT_COLUMNS[params.sort]} ${params.order}, id ${params.order}
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values,
    );
    let total: number | null = null;
    if (!params.cursor) {
      const count = await query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM product WHERE ${filterWhere}`,
        filterValues,
      );
      total = Number(count.rows[0]?.total ?? 0);
    }
    const hasExtra = result.rows.length > limit;
    const pageRows = hasExtra ? result.rows.slice(0, limit) : result.rows;
    const docs = await attachProductRelations(pageRows);
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasExtra && last && params.sort === "createdAt" ? encodeCursor(last.created_at_key, last.id) : null;
    return { docs, pagination: paginate(page, limit, total, nextCursor) };
  }

  async searchStorefront(term: string, limit: number): Promise<ProductRecord[]> {
    const result = await query<ProductSqlRow>(
      `SELECT ${PRODUCT_COLUMNS} FROM product
       WHERE deleted_at IS NULL AND status = 'published' AND (title ILIKE $1 OR sku ILIKE $1)
       ORDER BY created_at DESC, id DESC
       LIMIT $2`,
      [containsPattern(term), Math.min(Math.max(1, limit), 20)],
    );
    return attachProductRelations(result.rows);
  }
}

export const productQueries = new ProductQueries();
