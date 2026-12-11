import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

/**
 * Retention rules. Each predicate only matches rows that can no longer affect behaviour:
 * expired sessions/nonces/idempotency keys, rate-limit buckets that have fully refilled (identical
 * to an absent bucket), and delivered/skipped outbox rows past the audit window. Dead outbox rows
 * are kept for review (§18: never delete undelivered events).
 */
export const RETENTION_TARGETS = {
  sessions: "SELECT ctid FROM session WHERE expires_at < NOW()",
  nonces: "SELECT ctid FROM nonce WHERE expires_at < NOW()",
  idempotencyKeys: "SELECT ctid FROM idempotency_key WHERE expires_at < NOW()",
  rateLimitBuckets:
    "SELECT ctid FROM rate_limit_bucket WHERE last_refill_at < NOW() - make_interval(secs => (capacity / refill_per_second)::double precision)",
  deliveredOutbox:
    "SELECT ctid FROM outbox WHERE status IN ('sent', 'skipped') AND processed_at < NOW() - interval '30 days'",
  processedStripeEvents:
    "SELECT ctid FROM stripe_webhook_event WHERE processed_at < NOW() - interval '90 days'",
} as const;

export type RetentionTarget = keyof typeof RETENTION_TARGETS;

const TABLES: Record<RetentionTarget, string> = {
  sessions: "session",
  nonces: "nonce",
  idempotencyKeys: "idempotency_key",
  rateLimitBuckets: "rate_limit_bucket",
  deliveredOutbox: "outbox",
  processedStripeEvents: "stripe_webhook_event",
};

export class RetentionRepository {
  /** Deletes at most `batchSize` matching rows; small batches keep locks and WAL bursts short. */
  async deleteBatch(target: RetentionTarget, batchSize: number, client: PoolClient): Promise<number> {
    const result = await query(
      `DELETE FROM ${TABLES[target]} WHERE ctid = ANY(ARRAY(${RETENTION_TARGETS[target]} LIMIT $1))`,
      [batchSize],
      client,
    );
    return result.rowCount ?? 0;
  }

  /** Transaction-scoped advisory lock: only one worker prunes at a time; released at COMMIT. */
  async tryLock(lockKey: number, client: PoolClient): Promise<boolean> {
    const result = await query<{ locked: boolean }>(`SELECT pg_try_advisory_xact_lock($1) AS locked`, [lockKey], client);
    return Boolean(result.rows[0]?.locked);
  }
}

export const retentionRepository = new RetentionRepository();
