import { randomUUID } from "node:crypto";

import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

export type RefundStatus = "pending" | "succeeded" | "failed";
/** admin = refund form, stripe = made in the Stripe Dashboard, dispute = lost chargeback. */
export type RefundSource = "admin" | "stripe" | "dispute";

export type RefundRow = {
  id: string;
  sales_order_id: string;
  payment_attempt_id: string;
  request_key: string;
  provider_refund_id: string | null;
  amount_minor: string;
  reason: string;
  status: RefundStatus;
  source: RefundSource;
  last_error: string | null;
  created_at: Date;
};

export const REFUND_COLUMNS = `id, sales_order_id, payment_attempt_id, request_key, provider_refund_id, amount_minor, reason, status,
  source, last_error, created_at`;

async function sumMinor(orderId: string, statuses: readonly RefundStatus[], client?: PoolClient): Promise<number> {
  const result = await query<{ total: string }>(
    `SELECT coalesce(sum(amount_minor), 0)::text AS total FROM payment_refund WHERE sales_order_id = $1 AND status = ANY($2::text[])`,
    [orderId, statuses],
    client,
  );
  return Number(result.rows[0]?.total ?? "0");
}

/** Refund rows of an order. Every write runs on the caller's transaction. */
export class RefundRepository {
  async insert(
    input: { orderId: string; attemptId: string; requestKey: string; amountMinor: number; reason: string; createdBy: string },
    client: PoolClient,
  ): Promise<RefundRow | null> {
    const result = await query<RefundRow>(
      `INSERT INTO payment_refund (sales_order_id, payment_attempt_id, request_key, amount_minor, reason, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (request_key) DO NOTHING
       RETURNING ${REFUND_COLUMNS}`,
      [input.orderId, input.attemptId, input.requestKey, input.amountMinor, input.reason, input.createdBy],
      client,
    );
    return result.rows[0] ?? null;
  }

  /** Records money returned outside the admin panel, once per Stripe object; returns the locked row. */
  async ensureExternal(
    input: { orderId: string; attemptId: string; providerId: string; amountMinor: number; reason: string; source: "stripe" | "dispute" },
    client: PoolClient,
  ): Promise<RefundRow> {
    await query(
      `INSERT INTO payment_refund (sales_order_id, payment_attempt_id, request_key, provider_refund_id, amount_minor, reason, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (provider_refund_id) DO NOTHING`,
      [input.orderId, input.attemptId, randomUUID(), input.providerId, input.amountMinor, input.reason, input.source],
      client,
    );
    const result = await query<RefundRow>(
      `SELECT ${REFUND_COLUMNS} FROM payment_refund WHERE provider_refund_id = $1 FOR UPDATE`,
      [input.providerId],
      client,
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("External refund row could not be read back");
    }
    return row;
  }

  async findByKey(requestKey: string, client: PoolClient): Promise<RefundRow | null> {
    const result = await query<RefundRow>(`SELECT ${REFUND_COLUMNS} FROM payment_refund WHERE request_key = $1`, [requestKey], client);
    return result.rows[0] ?? null;
  }

  async findById(id: string, client?: PoolClient): Promise<RefundRow | null> {
    const lock = client ? " FOR UPDATE" : "";
    const result = await query<RefundRow>(`SELECT ${REFUND_COLUMNS} FROM payment_refund WHERE id = $1${lock}`, [id], client);
    return result.rows[0] ?? null;
  }

  /** Refunds that are pending or succeeded (reserved against the paid amount). */
  async reservedMinor(orderId: string, client?: PoolClient): Promise<number> {
    return sumMinor(orderId, ["pending", "succeeded"], client);
  }

  async succeededMinor(orderId: string, client?: PoolClient): Promise<number> {
    return sumMinor(orderId, ["succeeded"], client);
  }

  async hasPending(orderId: string, client: PoolClient): Promise<boolean> {
    return (await sumMinor(orderId, ["pending"], client)) > 0;
  }

  async setResult(
    id: string,
    input: { status: RefundStatus; providerRefundId?: string | undefined; lastError?: string | null | undefined },
    client: PoolClient,
  ): Promise<void> {
    await query(
      `UPDATE payment_refund SET status = $2, provider_refund_id = coalesce($3, provider_refund_id),
         last_error = $4, updated_at = now() WHERE id = $1`,
      [id, input.status, input.providerRefundId ?? null, input.lastError ?? null],
      client,
    );
  }

  /** Moves a refund to the back of the reconcile queue; `lastError` says why it could not be checked. */
  async touch(id: string, lastError: string | null = null, client?: PoolClient): Promise<void> {
    await query(
      `UPDATE payment_refund SET updated_at = now(), last_error = coalesce($2, last_error) WHERE id = $1 AND status = 'pending'`,
      [id, lastError],
      client,
    );
  }

  /** Pending refunds without an answer for 2 minutes, or already known to Stripe for an hour. */
  async listPending(limit: number): Promise<RefundRow[]> {
    const result = await query<RefundRow>(
      `SELECT ${REFUND_COLUMNS} FROM payment_refund
       WHERE status = 'pending'
         AND updated_at <= now() - CASE WHEN provider_refund_id IS NULL THEN interval '2 minutes' ELSE interval '1 hour' END
       ORDER BY updated_at ASC LIMIT $1`,
      [limit],
    );
    return result.rows;
  }

  async listByOrder(orderId: string): Promise<RefundRow[]> {
    const result = await query<RefundRow>(
      `SELECT ${REFUND_COLUMNS} FROM payment_refund WHERE sales_order_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [orderId],
    );
    return result.rows;
  }
}

export const refundRepository = new RefundRepository();
