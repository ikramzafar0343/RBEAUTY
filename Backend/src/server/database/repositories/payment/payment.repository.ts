import type { PoolClient } from "pg";

import { minorToDecimal } from "@/constants/money";
import { query } from "@/server/database/query";
import { REFUND_COLUMNS, type RefundRow } from "@/server/database/repositories/payment/refund.repository";

export type PaymentAttemptRow = {
  id: string;
  sales_order_id: string;
  provider_intent_id: string | null;
  amount_minor: string;
  currency: string;
  status: string;
  last_error: string | null;
  /** Set when Stripe received a different amount than the order; the order is then not marked paid. */
  mismatch_received_minor: string | null;
  expires_at: Date;
  created_at: Date;
};

/** Marks an attempt that needs a person: Stripe charged a different amount than the order. */
export const AMOUNT_MISMATCH_ERROR = "Amount mismatch with Stripe";

/** Marks a closed attempt the saved key could not find at Stripe. Nobody knows yet whether it was paid. */
export const NOT_FOUND_ERROR = "Not found at Stripe with the saved key";

/** Such attempts are looked up again every hour for a week after they ended or the key changed. */
const RECHECK_DUE = `status = 'canceled' AND last_error = '${NOT_FOUND_ERROR}'
  AND expires_at > now() - interval '7 days' AND updated_at <= now() - interval '1 hour'`;

const ATTEMPT_COLUMNS = `id, sales_order_id, provider_intent_id, amount_minor, currency, status, last_error,
  mismatch_received_minor, expires_at, created_at`;

/**
 * A payment that can still go through at Stripe: its order waits for it, and it has a PaymentIntent or
 * may be getting one right now (creation stops with the window; the extra minute covers a late answer).
 */
const OPEN_AT_STRIPE = `(provider_intent_id IS NOT NULL OR expires_at > now() - interval '1 minute') AND mismatch_received_minor IS NULL
  AND status IN ('created', 'requires_action', 'processing', 'failed')
  AND EXISTS (SELECT 1 FROM sales_order o
    WHERE o.id = payment_attempt.sales_order_id AND o.payment_status IN ('awaiting_payment', 'processing'))`;

/** Payment attempts and the order's payment columns. Every write runs on the caller's transaction. */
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

  async findAttemptByIntent(intentId: string, client: PoolClient, options: { forUpdate?: boolean } = {}): Promise<PaymentAttemptRow | null> {
    const result = await query<PaymentAttemptRow>(
      `SELECT ${ATTEMPT_COLUMNS} FROM payment_attempt WHERE provider_intent_id = $1${options.forUpdate ? " FOR UPDATE" : ""}`,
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

  async markMismatch(attemptId: string, receivedMinor: number, client: PoolClient): Promise<void> {
    await query(
      `UPDATE payment_attempt SET status = 'failed', last_error = $2, mismatch_received_minor = $3, updated_at = now() WHERE id = $1`,
      [attemptId, AMOUNT_MISMATCH_ERROR, receivedMinor],
      client,
    );
  }

  /** Amount (minor) Stripe holds per order for payments that did not match the order total. */
  async unsettledMismatches(orderIds: readonly string[], client?: PoolClient): Promise<Map<string, number>> {
    if (orderIds.length === 0) {
      return new Map();
    }
    const result = await query<{ sales_order_id: string; held: string }>(
      `SELECT a.sales_order_id, (a.mismatch_received_minor - coalesce(sum(r.amount_minor), 0))::text AS held
       FROM payment_attempt a
       LEFT JOIN payment_refund r ON r.payment_attempt_id = a.id AND r.status = 'succeeded'
       WHERE a.sales_order_id = ANY($1::uuid[]) AND a.mismatch_received_minor IS NOT NULL
       GROUP BY a.id
       HAVING a.mismatch_received_minor > coalesce(sum(r.amount_minor), 0)`,
      [orderIds],
      client,
    );
    return new Map(result.rows.map((row) => [row.sales_order_id, Number(row.held)]));
  }

  /**
   * Open attempts that need a server-side look (abandoned, or no webhook arrived yet). A declined card
   * ("failed") stays open: the customer can try again until the payment window ends. Least recently
   * checked first, so rows that keep failing never hold up the others (see touchAttempt). Attempts
   * closed without knowing whether they were paid come back too (RECHECK_DUE).
   */
  async listAttemptsToReconcile(olderThan: Date, limit: number, client?: PoolClient): Promise<PaymentAttemptRow[]> {
    const result = await query<PaymentAttemptRow>(
      `SELECT ${ATTEMPT_COLUMNS} FROM payment_attempt
       WHERE (status IN ('created', 'requires_action', 'processing')
           OR (status = 'failed' AND last_error IS DISTINCT FROM $3 AND EXISTS (
             SELECT 1 FROM sales_order o
             WHERE o.id = payment_attempt.sales_order_id AND o.payment_status IN ('awaiting_payment', 'processing'))))
         AND (expires_at <= now() OR created_at <= $1)
          OR (${RECHECK_DUE})
       ORDER BY updated_at ASC, id LIMIT $2`,
      [olderThan, limit, AMOUNT_MISMATCH_ERROR],
      client,
    );
    return result.rows;
  }

  async touchAttempt(attemptId: string): Promise<void> {
    await query(`UPDATE payment_attempt SET updated_at = now() WHERE id = $1`, [attemptId]);
  }

  /** A new key may find what the old one could not: checks those attempts now and for another week. */
  async recheckNotFound(client: PoolClient): Promise<void> {
    await query(
      `UPDATE payment_attempt SET expires_at = now(), updated_at = now() - interval '1 hour' WHERE status = 'canceled' AND last_error = $1`,
      [NOT_FOUND_ERROR],
      client,
    );
  }

  /** Open payments and pending refunds that only the current Stripe key can settle. */
  async listUnsettled(limit: number): Promise<{ attempts: PaymentAttemptRow[]; refunds: RefundRow[] }> {
    const [attempts, refunds] = await Promise.all([
      query<PaymentAttemptRow>(`SELECT ${ATTEMPT_COLUMNS} FROM payment_attempt WHERE ${OPEN_AT_STRIPE} ORDER BY expires_at LIMIT $1`, [limit]),
      query<RefundRow>(`SELECT ${REFUND_COLUMNS} FROM payment_refund WHERE status = 'pending' ORDER BY updated_at LIMIT $1`, [limit]),
    ]);
    return { attempts: attempts.rows, refunds: refunds.rows };
  }

  async countUnsettled(exceptIds: readonly string[], client?: PoolClient): Promise<{ attempts: number; refunds: number }> {
    const result = await query<{ attempts: string; refunds: string }>(
      `SELECT (SELECT count(*) FROM payment_attempt WHERE ${OPEN_AT_STRIPE} AND id <> ALL($1::uuid[]))::text AS attempts,
              (SELECT count(*) FROM payment_refund WHERE status = 'pending' AND id <> ALL($1::uuid[]))::text AS refunds`,
      [exceptIds],
      client,
    );
    return { attempts: Number(result.rows[0]?.attempts ?? 0), refunds: Number(result.rows[0]?.refunds ?? 0) };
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
}

export const paymentRepository = new PaymentRepository();
