import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

export type WebhookEventRow = {
  event_id: string;
  event_type: string;
  payload: unknown;
  attempts: number;
};

/** Stripe webhook inbox: accept once per event id, then the worker applies events in order received. */
export class WebhookInboxRepository {
  /** Returns false for a redelivery of an event already stored. */
  async accept(eventId: string, eventType: string, payload: unknown): Promise<boolean> {
    const result = await query(
      `INSERT INTO stripe_webhook_event (event_id, event_type, payload) VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (event_id) DO NOTHING`,
      [eventId, eventType, JSON.stringify(payload)],
    );
    return (result.rowCount ?? 0) === 1;
  }

  /** Claims due events (SKIP LOCKED: several workers never apply the same event at once). */
  async claimDue(limit: number, client: PoolClient): Promise<WebhookEventRow[]> {
    const result = await query<WebhookEventRow>(
      `SELECT event_id, event_type, payload, attempts FROM stripe_webhook_event
       WHERE processed_at IS NULL AND next_attempt_at <= now()
       ORDER BY received_at ASC LIMIT $1
       FOR UPDATE SKIP LOCKED`,
      [limit],
      client,
    );
    return result.rows;
  }

  async markProcessed(eventId: string, client: PoolClient): Promise<void> {
    await query(`UPDATE stripe_webhook_event SET processed_at = now(), last_error = NULL WHERE event_id = $1`, [eventId], client);
  }

  /** Exponential backoff (30 s · 2^attempts, max 1 h); after 12 failures the event stays parked for review. */
  async markFailed(eventId: string, error: string, client: PoolClient): Promise<void> {
    await query(
      `UPDATE stripe_webhook_event SET attempts = attempts + 1, last_error = $2,
         next_attempt_at = CASE WHEN attempts + 1 >= 12 THEN 'infinity'::timestamptz
           ELSE now() + least(interval '1 hour', interval '30 seconds' * power(2, attempts)) END
       WHERE event_id = $1`,
      [eventId, error.slice(0, 500)],
      client,
    );
  }
}

export const webhookInboxRepository = new WebhookInboxRepository();
