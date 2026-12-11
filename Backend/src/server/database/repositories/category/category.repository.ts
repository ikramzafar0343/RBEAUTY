import type { PoolClient } from "pg";

import type { GlowMode } from "@/constants/card-glow";
import { query } from "@/server/database/query";

export type CategoryRow = {
  id: string;
  slug: string;
  label: string;
  sort_order: number;
  is_active: boolean;
  description: string;
  image_url: string;
  card_color: string;
  show_on_homepage: boolean;
  glow_mode: string;
  glow_color: string | null;
  created_at: Date;
  updated_at: Date;
  product_count?: number;
};

const COLUMNS = `id, slug, label, sort_order, is_active, description, image_url, card_color, show_on_homepage, glow_mode, glow_color, created_at, updated_at`;

export type CategoryWrite = {
  slug: string;
  label: string;
  sortOrder: number;
  description?: string | undefined;
  imageUrl?: string | undefined;
  cardColor?: string | undefined;
  showOnHomepage?: boolean | undefined;
  glowMode?: GlowMode | undefined;
  glowColor?: string | null | undefined;
};

export type CategoryPatch = {
  label?: string | undefined;
  slug?: string | undefined;
  sortOrder?: number | undefined;
  isActive?: boolean | undefined;
  description?: string | undefined;
  imageUrl?: string | undefined;
  cardColor?: string | undefined;
  showOnHomepage?: boolean | undefined;
  glowMode?: GlowMode | undefined;
  glowColor?: string | null | undefined;
};

export class CategoryRepository {
  async listActive(client?: PoolClient): Promise<CategoryRow[]> {
    const result = await query<CategoryRow>(
      `SELECT ${COLUMNS} FROM product_category WHERE is_active = true ORDER BY sort_order ASC, label ASC`,
      [],
      client,
    );
    return result.rows;
  }

  async listAdmin(client?: PoolClient): Promise<CategoryRow[]> {
    const result = await query<CategoryRow>(
      `SELECT c.id, c.slug, c.label, c.sort_order, c.is_active, c.description, c.image_url, c.card_color,
              c.show_on_homepage, c.glow_mode, c.glow_color, c.created_at, c.updated_at,
              (
                SELECT count(*)::int FROM product p
                WHERE p.category = c.slug OR p.categories @> ARRAY[c.slug]::text[]
              ) AS product_count
       FROM product_category c
       ORDER BY c.sort_order ASC, c.label ASC`,
      [],
      client,
    );
    return result.rows;
  }

  async findById(id: string, client?: PoolClient): Promise<CategoryRow | null> {
    const result = await query<CategoryRow>(`SELECT ${COLUMNS} FROM product_category WHERE id = $1`, [id], client);
    return result.rows[0] ?? null;
  }

  async findBySlug(slug: string, client?: PoolClient): Promise<CategoryRow | null> {
    const result = await query<CategoryRow>(`SELECT ${COLUMNS} FROM product_category WHERE slug = $1`, [slug], client);
    return result.rows[0] ?? null;
  }

  async findActiveBySlugs(slugs: readonly string[], client?: PoolClient): Promise<CategoryRow[]> {
    if (slugs.length === 0) {
      return [];
    }
    const result = await query<CategoryRow>(
      `SELECT ${COLUMNS} FROM product_category WHERE is_active = true AND slug = ANY($1::text[])`,
      [slugs],
      client,
    );
    return result.rows;
  }

  async nextSortOrder(client?: PoolClient): Promise<number> {
    const result = await query<{ next: number }>(
      `SELECT coalesce(max(sort_order), 0) + 10 AS next FROM product_category`,
      [],
      client,
    );
    return result.rows[0]?.next ?? 10;
  }

  async insert(input: CategoryWrite, client: PoolClient): Promise<CategoryRow> {
    const result = await query<CategoryRow>(
      `INSERT INTO product_category (
         slug, label, sort_order, is_active, description, image_url, card_color, show_on_homepage,
         glow_mode, glow_color
       ) VALUES ($1, $2, $3, true, $4, $5, $6, $7, $8, $9)
       RETURNING ${COLUMNS}`,
      [
        input.slug,
        input.label,
        input.sortOrder,
        input.description ?? "",
        input.imageUrl ?? "",
        input.cardColor ?? "",
        input.showOnHomepage ?? true,
        input.glowMode ?? "default",
        input.glowMode === "custom" ? (input.glowColor ?? null) : null,
      ],
      client,
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Category insert returned no row");
    }
    return row;
  }

  async update(id: string, input: CategoryPatch, client: PoolClient): Promise<CategoryRow | null> {
    const result = await query<CategoryRow>(
      `UPDATE product_category SET
         label = coalesce($2, label),
         slug = coalesce($3, slug),
         sort_order = coalesce($4, sort_order),
         is_active = coalesce($5, is_active),
         description = coalesce($6, description),
         image_url = coalesce($7, image_url),
         card_color = coalesce($8, card_color),
         show_on_homepage = coalesce($9, show_on_homepage),
         glow_mode = coalesce($10, glow_mode),
         glow_color = CASE WHEN $10::text IS NULL THEN glow_color WHEN $10::text = 'custom' THEN $11 ELSE NULL END,
         updated_at = now()
       WHERE id = $1
       RETURNING ${COLUMNS}`,
      [
        id,
        input.label ?? null,
        input.slug ?? null,
        input.sortOrder ?? null,
        input.isActive ?? null,
        input.description ?? null,
        input.imageUrl ?? null,
        input.cardColor ?? null,
        input.showOnHomepage ?? null,
        input.glowMode ?? null,
        input.glowColor ?? null,
      ],
      client,
    );
    return result.rows[0] ?? null;
  }

  async countProductsUsingSlug(slug: string, client?: PoolClient): Promise<number> {
    const result = await query<{ n: number }>(
      `SELECT count(*)::int AS n FROM product
       WHERE category = $1 OR categories @> ARRAY[$1]::text[]`,
      [slug],
      client,
    );
    return result.rows[0]?.n ?? 0;
  }

  async rewriteProductSlugs(from: string, to: string, client: PoolClient): Promise<void> {
    await query(
      `UPDATE product SET
         category = CASE WHEN category = $1 THEN $2 ELSE category END,
         categories = ARRAY(
           SELECT CASE WHEN x = $1 THEN $2 ELSE x END
           FROM unnest(categories) AS x
         ),
         updated_at = now()
       WHERE category = $1 OR categories @> ARRAY[$1]::text[]`,
      [from, to],
      client,
    );
  }

  async delete(id: string, client: PoolClient): Promise<CategoryRow | null> {
    const result = await query<CategoryRow>(
      `DELETE FROM product_category WHERE id = $1 RETURNING ${COLUMNS}`,
      [id],
      client,
    );
    return result.rows[0] ?? null;
  }
}

export const categoryRepository = new CategoryRepository();
