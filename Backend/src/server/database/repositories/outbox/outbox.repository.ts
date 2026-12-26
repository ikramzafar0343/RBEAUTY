import type { PoolClient } from "pg";

import { query } from "@/server/database/query";
import type { OutboxEntry } from "@/server/notifications/outbox-messages";

export type ClaimedOutboxRow = {
  id: string;
  topic: string;
  payload: unknown;
  attempts: number;
  max_attempts: number;
  lease_token: string;
};

export type OutboxStatus = "pending" | "processing" | "sent" | "skipped" | "dead";

const MAX_ERROR_LENGTH = 2000;

export class OutboxRepository {
  /**
   * Must run on the business transaction's client so events commit (or roll back) with it. An entry
   * whose dedupeKey was already used is skipped.
   */
  async enqueue(entries: readonly OutboxEntry[], client: PoolClient): Promise<void> {
    if (entries.length === 0) {
      return;
    }
    const values: unknown[] = [];
    const rows = entries.map((entry, index) => {
      const offset = index * 5;
      values.push(entry.topic, entry.aggregateType, entry.aggregateId, JSON.stringify(entry.payload), entry.dedupeKey ?? null);
      return `($${offset + 1}, $${offset + 2}, $${offset + 3}::uuid, $${offset + 4}::jsonb, $${offset + 5})`;
    });
    await query(
      `INSERT INTO outbox (topic, aggregate_type, aggregate_id, payload, dedupe_key) VALUES ${rows.join(", ")}
       ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
      values,
      client,
    );
  }

  /**
   * Leases up to `limit` due rows (pending, or processing with an expired lease). One autocommit
   * statement: SKIP LOCKED keeps concurrent workers off each other's rows, and each claim gets a
   * fresh lease token that fences later status updates from stale workers.
   */
  async claimBatch(limit: number, leaseSeconds: number): Promise<ClaimedOutboxRow[]> {
    const result = await query<ClaimedOutboxRow>(
      `WITH due AS (
         SELECT id FROM outbox
         WHERE (status = 'pending' AND available_at <= NOW())
            OR (status = 'processing' AND locked_until < NOW())
         ORDER BY available_at ASC
         LIMIT $1
         FOR UPDATE SKIP LOCKED
       )
       UPDATE outbox o SET
         status = 'processing',
         attempts = o.attempts + 1,
         lease_token = gen_random_uuid(),
         locked_until = NOW() + make_interval(secs => $2)
       FROM due
       WHERE o.id = due.id
       RETURNING o.id, o.topic, o.payload, o.attempts, o.max_attempts, o.lease_token`,
      [limit, leaseSeconds],
    );
    return result.rows;
  }

  /** Final states. Returns false when the lease was lost (another worker re-claimed the row). */
  async finish(id: string, leaseToken: string, status: "sent" | "skipped" | "dead", error: string | null): Promise<boolean> {
    const result = await query(
      `UPDATE outbox SET status = $3, last_error = $4, processed_at = NOW(), lease_token = NULL, locked_until = NULL
       WHERE id = $1 AND lease_token = $2 AND status = 'processing'`,
      [id, leaseToken, status, error ? error.slice(0, MAX_ERROR_LENGTH) : null],
    );
    return (result.rowCount ?? 0) === 1;
  }

  /** Schedules another attempt after `delaySeconds`. */
  async retryLater(id: string, leaseToken: string, delaySeconds: number, error: string): Promise<boolean> {
    const result = await query(
      `UPDATE outbox SET status = 'pending', last_error = $3, lease_token = NULL, locked_until = NULL,
         available_at = NOW() + make_interval(secs => $4)
       WHERE id = $1 AND lease_token = $2 AND status = 'processing'`,
      [id, leaseToken, error.slice(0, MAX_ERROR_LENGTH), delaySeconds],
    );
    return (result.rowCount ?? 0) === 1;
  }
}

export const outboxRepository = new OutboxRepository();
