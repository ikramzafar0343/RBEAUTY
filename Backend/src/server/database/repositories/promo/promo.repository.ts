import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

export type PromoRow = {
  id: string;
  code: string;
  discount_type: string;
  amount: string;
  min_subtotal: string;
  active: boolean;
  created_at: Date;
};

const COLUMNS = `id, code, discount_type, amount, min_subtotal, active, created_at`;
const MAX_PROMOS = 500;

export class PromoRepository {
  async list(): Promise<PromoRow[]> {
    const result = await query<PromoRow>(`SELECT ${COLUMNS} FROM promo_code ORDER BY created_at DESC LIMIT $1`, [MAX_PROMOS]);
    return result.rows;
  }

  async findActiveByCode(code: string, client?: PoolClient): Promise<PromoRow | null> {
    const result = await query<PromoRow>(
      `SELECT ${COLUMNS} FROM promo_code WHERE upper(code) = upper($1) AND active = true`,
      [code.trim()],
      client,
    );
    return result.rows[0] ?? null;
  }

  async insert(
    input: { code: string; discountType: string; amount: string; minSubtotal: string; active: boolean },
    client: PoolClient,
  ): Promise<PromoRow> {
    const result = await query<PromoRow>(
      `INSERT INTO promo_code (code, discount_type, amount, min_subtotal, active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${COLUMNS}`,
      [input.code.trim().toUpperCase(), input.discountType, input.amount, input.minSubtotal, input.active],
      client,
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Promo insert returned no row");
    }
    return row;
  }

  /** Returns the row before and after the change, or null when it does not exist. */
  async setActive(id: string, active: boolean, client: PoolClient): Promise<{ before: PromoRow; after: PromoRow } | null> {
    const before = await query<PromoRow>(`SELECT ${COLUMNS} FROM promo_code WHERE id = $1 FOR UPDATE`, [id], client);
    const previous = before.rows[0];
    if (!previous) {
      return null;
    }
    const result = await query<PromoRow>(
      `UPDATE promo_code SET active = $2 WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, active],
      client,
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Locked promo row disappeared during update");
    }
    return { before: previous, after: row };
  }
}

export const promoRepository = new PromoRepository();
