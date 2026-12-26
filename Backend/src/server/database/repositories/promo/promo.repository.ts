import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

export type PromoRow = {
  id: string;
  code: string;
  discount_type: string;
  amount: string;
  min_subtotal: string;
  active: boolean;
  /** Calendar days (YYYY-MM-DD) in PROMO_TIME_ZONE. */
  starts_on: string | null;
  ends_on: string | null;
  max_uses: number | null;
  max_uses_per_customer: number | null;
  version: number;
  created_at: Date;
};

export type PromoWrite = {
  code: string;
  discountType: string;
  amount: string;
  minSubtotal: string;
  startsOn: string | null;
  endsOn: string | null;
  maxUses: number | null;
  maxUsesPerCustomer: number | null;
};

const COLUMNS = `id, code, discount_type, amount, min_subtotal, active, starts_on::text AS starts_on,
  ends_on::text AS ends_on, max_uses, max_uses_per_customer, version, created_at`;
const MAX_PROMOS = 500;

function writeValues(input: PromoWrite): unknown[] {
  return [
    input.code,
    input.discountType,
    input.amount,
    input.minSubtotal,
    input.startsOn,
    input.endsOn,
    input.maxUses,
    input.maxUsesPerCustomer,
  ];
}

export class PromoRepository {
  /** Newest first, with how many orders currently count against each code's limit. */
  async list(): Promise<Array<PromoRow & { used_count: number }>> {
    const result = await query<PromoRow & { used_count: number }>(
      `SELECT ${COLUMNS}, COALESCE(u.used, 0)::int AS used_count
       FROM promo_code
       LEFT JOIN (
         SELECT promo_id, COUNT(*) AS used FROM promo_redemption WHERE released_at IS NULL GROUP BY promo_id
       ) u ON u.promo_id = promo_code.id
       ORDER BY created_at DESC LIMIT $1`,
      [MAX_PROMOS],
    );
    return result.rows;
  }

  /** `forUpdate` serialises checkouts using one code, so its limits are counted one at a time. */
  async findActiveByCode(code: string, client?: PoolClient, options: { forUpdate?: boolean } = {}): Promise<PromoRow | null> {
    const result = await query<PromoRow>(
      `SELECT ${COLUMNS} FROM promo_code WHERE upper(code) = upper($1) AND active = true ${options.forUpdate ? "FOR UPDATE" : ""}`,
      [code.trim()],
      client,
    );
    return result.rows[0] ?? null;
  }

  async lockById(id: string, client: PoolClient): Promise<PromoRow | null> {
    const result = await query<PromoRow>(`SELECT ${COLUMNS} FROM promo_code WHERE id = $1 FOR UPDATE`, [id], client);
    return result.rows[0] ?? null;
  }

  async insert(input: PromoWrite, client: PoolClient): Promise<PromoRow> {
    const result = await query<PromoRow>(
      `INSERT INTO promo_code (
         code, discount_type, amount, min_subtotal, starts_on, ends_on, max_uses, max_uses_per_customer, active
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
       RETURNING ${COLUMNS}`,
      writeValues(input),
      client,
    );
    return this.one(result.rows);
  }

  /** Caller holds the row lock (lockById). */
  async update(id: string, input: PromoWrite, client: PoolClient): Promise<PromoRow> {
    const result = await query<PromoRow>(
      `UPDATE promo_code
       SET code = $1, discount_type = $2, amount = $3, min_subtotal = $4, starts_on = $5, ends_on = $6,
           max_uses = $7, max_uses_per_customer = $8, version = version + 1
       WHERE id = $9 RETURNING ${COLUMNS}`,
      [...writeValues(input), id],
      client,
    );
    return this.one(result.rows);
  }

  /** Caller holds the row lock (lockById). */
  async setActive(id: string, active: boolean, client: PoolClient): Promise<PromoRow> {
    const result = await query<PromoRow>(
      `UPDATE promo_code SET active = $2 WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, active],
      client,
    );
    return this.one(result.rows);
  }

  /** Deletes a code no order ever used; returns false when one did. Caller holds the row lock. */
  async removeUnused(id: string, client: PoolClient): Promise<boolean> {
    const result = await query(
      `DELETE FROM promo_code p WHERE p.id = $1 AND NOT EXISTS (SELECT 1 FROM promo_redemption r WHERE r.promo_id = p.id)`,
      [id],
      client,
    );
    return (result.rowCount ?? 0) > 0;
  }

  async countUses(promoId: string, email: string | null, client?: PoolClient): Promise<{ total: number; byCustomer: number }> {
    const result = await query<{ total: number; by_customer: number }>(
      `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE customer_email = $2)::int AS by_customer
       FROM promo_redemption WHERE promo_id = $1 AND released_at IS NULL`,
      [promoId, email],
      client,
    );
    return { total: result.rows[0]?.total ?? 0, byCustomer: result.rows[0]?.by_customer ?? 0 };
  }

  async recordUse(input: { promoId: string; orderId: string; email: string }, client: PoolClient): Promise<void> {
    await query(
      `INSERT INTO promo_redemption (sales_order_id, promo_id, customer_email) VALUES ($1, $2, $3)`,
      [input.orderId, input.promoId, input.email],
      client,
    );
  }

  /** Gives a cancelled order's use back. Safe to repeat, and for orders without a code. */
  async releaseUse(orderId: string, client: PoolClient): Promise<void> {
    await query(
      `UPDATE promo_redemption SET released_at = NOW() WHERE sales_order_id = $1 AND released_at IS NULL`,
      [orderId],
      client,
    );
  }

  private one(rows: PromoRow[]): PromoRow {
    const [row] = rows;
    if (!row) {
      throw new Error("Promo write returned no row");
    }
    return row;
  }
}

export const promoRepository = new PromoRepository();
