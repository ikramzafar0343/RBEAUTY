import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

/** Stripe disputes (chargebacks) of an order. Runs on the caller's transaction, with the order locked. */
export const disputeRepository = {
  /** Stores the dispute; a closed one never reopens. `changed` is false when this repeats a known state. */
  async record(
    input: { id: string; orderId: string; amountMinor: number; reason: string; status: string; closed: boolean },
    client: PoolClient,
  ): Promise<{ changed: boolean }> {
    const result = await query(
      `INSERT INTO payment_dispute (provider_dispute_id, sales_order_id, amount_minor, reason, status, closed_at)
       VALUES ($1, $2, $3, $4, $5, CASE WHEN $6::boolean THEN now() END)
       ON CONFLICT (provider_dispute_id) DO UPDATE
         SET status = EXCLUDED.status, closed_at = EXCLUDED.closed_at, updated_at = now()
         WHERE payment_dispute.closed_at IS NULL AND EXCLUDED.closed_at IS NOT NULL`,
      [input.id, input.orderId, input.amountMinor, input.reason, input.status, input.closed],
      client,
    );
    return { changed: (result.rowCount ?? 0) === 1 };
  },

  async countByOrder(orderId: string, client: PoolClient): Promise<{ total: number; open: number }> {
    const result = await query<{ total: string; open: string }>(
      `SELECT count(*)::text AS total, count(*) FILTER (WHERE closed_at IS NULL)::text AS open
       FROM payment_dispute WHERE sales_order_id = $1`,
      [orderId],
      client,
    );
    return { total: Number(result.rows[0]?.total ?? 0), open: Number(result.rows[0]?.open ?? 0) };
  },
};
