import type { PoolClient } from "pg";

import { minorToDecimal } from "@/constants/money";
import { query } from "@/server/database/query";

export type PaymentAttemptRow = {
  id: string;
  sales_order_id: string;
  provider_intent_id: string | null;
  amount_minor: string;
  currency: string;
  status: string;
  last_error: string | null;
  expires_at: Date;
  created_at: Date;
};

export type RefundRow = {
  id: string;
  sales_order_id: string;
  payment_attempt_id: string;
  request_key: string;
  provider_refund_id: string | null;
  amount_minor: string;
  reason: string;
  status: string;
  last_error: string | null;
  created_at: Date;
};

/** Marks an attempt that needs a person: Stripe charged a different amount than the order. */
export const AMOUNT_MISMATCH_ERROR = "Amount mismatch with Stripe";

const ATTEMPT_COLUMNS = `id, sales_order_id, provider_intent_id, amount_minor, currency, status, last_error, expires_at, created_at`;
const REFUND_COLUMNS = `id, sales_order_id, payment_attempt_id, request_key, provider_refund_id, amount_minor, reason, status,
  last_error, created_at`;

/** Payment attempts, refunds and the order's payment columns. Every write runs on the caller's transaction. */
export class PaymentRepository {
  async insertAttempt(
    input: { orderId: string; amountMinor: number; currency: string; expiresAt: Date },
    client: PoolClient,
  ): Promise<PaymentAttemptRow> {
    const result = await query<PaymentAttemptRow>(
      `INSERT INTO payment_attempt (sales_order_id, amount_minor, currency, expires_at)
       VALUES ($1, $2, $3, $4) RETURNING ${ATTEMPT_COLUMNS}`,
      [input.orderId, input.amountMinor, input.currency, input.expiresAt],
      client,
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("payment_attempt insert returned no row");
    }
    return row;
  }

  async findAttemptByOrder(orderId: string, client?: PoolClient, options: { forUpdate?: boolean } = {}): Promise<PaymentAttemptRow | null> {
    const result = await query<PaymentAttemptRow>(
      `SELECT ${ATTEMPT_COLUMNS} FROM payment_attempt WHERE sales_order_id = $1${options.forUpdate ? " FOR UPDATE" : ""}`,
      [orderId],
      client,
    );
    return result.rows[0] ?? null;
  }

  async findAttemptByIntent(intentId: string, client: PoolClient): Promise<PaymentAttemptRow | null> {
    const result = await query<PaymentAttemptRow>(
      `SELECT ${ATTEMPT_COLUMNS} FROM payment_attempt WHERE provider_intent_id = $1 FOR UPDATE`,
      [intentId],
      client,
    );
    return result.rows[0] ?? null;
  }

  /** Records the Stripe PaymentIntent id once; a different id for the same attempt is a bug. */
  async setIntentId(attemptId: string, intentId: string, client?: PoolClient): Promise<void> {
    const result = await query(
      `UPDATE payment_attempt SET provider_intent_id = $2, updated_at = now()
       WHERE id = $1 AND (provider_intent_id IS NULL OR provider_intent_id = $2)`,
      [attemptId, intentId],
      client,
    );
    if ((result.rowCount ?? 0) !== 1) {
      throw new Error(`payment_attempt ${attemptId} already has a different PaymentIntent`);
    }
  }

  async setAttemptStatus(attemptId: string, status: string, lastError: string | null, client: PoolClient): Promise<void> {
    await query(
      `UPDATE payment_attempt SET status = $2, last_error = $3, updated_at = now() WHERE id = $1`,
      [attemptId, status, lastError],
      client,
    );
  }

  /**
   * Open attempts that need a server-side look (abandoned, or no webhook arrived yet). A declined card
   * ("failed") stays open: the customer can try again until the payment window ends.
   */
  async listAttemptsToReconcile(olderThan: Date, limit: number, client?: PoolClient): Promise<PaymentAttemptRow[]> {
    const result = await query<PaymentAttemptRow>(
      `SELECT ${ATTEMPT_COLUMNS} FROM payment_attempt
       WHERE (status IN ('created', 'requires_action', 'processing')
           OR (status = 'failed' AND last_error IS DISTINCT FROM $3 AND EXISTS (
             SELECT 1 FROM sales_order o
             WHERE o.id = payment_attempt.sales_order_id AND o.payment_status IN ('awaiting_payment', 'processing'))))
         AND (expires_at <= now() OR created_at <= $1)
       ORDER BY created_at ASC LIMIT $2`,
      [olderThan, limit, AMOUNT_MISMATCH_ERROR],
      client,
    );
    return result.rows;
  }

  async setOrderPaymentStatus(
    orderId: string,
    input: { paymentStatus: string; amountPaidMinor?: number | undefined; amountRefundedMinor?: number | undefined },
    client: PoolClient,
  ): Promise<void> {
    const decimal = (minor: number | undefined) => (minor === undefined ? null : minorToDecimal(minor));
    await query(
      `UPDATE sales_order SET payment_status = $2,
         amount_paid = coalesce($3::numeric, amount_paid),
         amount_refunded = coalesce($4::numeric, amount_refunded),
         version = version + 1
       WHERE id = $1`,
      [orderId, input.paymentStatus, decimal(input.amountPaidMinor), decimal(input.amountRefundedMinor)],
      client,
    );
  }

  async insertRefund(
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

  async findRefundByKey(requestKey: string, client: PoolClient): Promise<RefundRow | null> {
    const result = await query<RefundRow>(`SELECT ${REFUND_COLUMNS} FROM payment_refund WHERE request_key = $1`, [requestKey], client);
    return result.rows[0] ?? null;
  }

  async findRefund(id: string, client: PoolClient): Promise<RefundRow | null> {
    const result = await query<RefundRow>(`SELECT ${REFUND_COLUMNS} FROM payment_refund WHERE id = $1 FOR UPDATE`, [id], client);
    return result.rows[0] ?? null;
  }

  /** Sum of refunds that are pending or succeeded (reserved against the paid amount). */
  async reservedRefundMinor(orderId: string, client: PoolClient): Promise<number> {
    const result = await query<{ total: string }>(
      `SELECT coalesce(sum(amount_minor), 0)::text AS total FROM payment_refund
       WHERE sales_order_id = $1 AND status IN ('pending', 'succeeded')`,
      [orderId],
      client,
    );
    return Number(result.rows[0]?.total ?? "0");
  }

  async succeededRefundMinor(orderId: string, client: PoolClient): Promise<number> {
    const result = await query<{ total: string }>(
      `SELECT coalesce(sum(amount_minor), 0)::text AS total FROM payment_refund WHERE sales_order_id = $1 AND status = 'succeeded'`,
      [orderId],
      client,
    );
    return Number(result.rows[0]?.total ?? "0");
  }

  async setRefundResult(
    id: string,
    input: { status: "pending" | "succeeded" | "failed"; providerRefundId?: string | undefined; lastError?: string | null | undefined },
    client: PoolClient,
  ): Promise<void> {
    await query(
      `UPDATE payment_refund SET status = $2, provider_refund_id = coalesce($3, provider_refund_id),
         last_error = $4, updated_at = now() WHERE id = $1`,
      [id, input.status, input.providerRefundId ?? null, input.lastError ?? null],
      client,
    );
  }

  async listRefunds(orderId: string, client?: PoolClient): Promise<RefundRow[]> {
    const result = await query<RefundRow>(
      `SELECT ${REFUND_COLUMNS} FROM payment_refund WHERE sales_order_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [orderId],
      client,
    );
    return result.rows;
  }
}

export const paymentRepository = new PaymentRepository();
