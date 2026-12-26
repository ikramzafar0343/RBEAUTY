import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

export type AuditActor = {
  readonly id: string;
  readonly email: string;
  readonly role: string;
};

export type AuditEntry = {
  readonly actor: AuditActor;
  /** `<entity>.<verb>`, e.g. `order.status_changed`. */
  readonly action: string;
  readonly entityType:
    | "order"
    | "product"
    | "promo"
    | "storefront"
    | "contact"
    | "newsletter"
    | "category"
    | "payment_settings"
    | "refund"
    | "support_conversation"
    | "support_settings";
  readonly entityId: string;
  readonly before: unknown;
  readonly after: unknown;
};

/** Append-only admin audit trail; always written on the mutation's own transaction. */
export class AdminAuditRepository {
  async record(entry: AuditEntry, client: PoolClient): Promise<void> {
    await query(
      `INSERT INTO admin_audit_log (actor_id, actor_email, actor_role, action, entity_type, entity_id, before, after)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb)`,
      [
        entry.actor.id,
        entry.actor.email,
        entry.actor.role,
        entry.action,
        entry.entityType,
        entry.entityId,
        entry.before === null ? null : JSON.stringify(entry.before),
        entry.after === null ? null : JSON.stringify(entry.after),
      ],
      client,
    );
  }

  /** An admin's cancel request without a recorded cancellation, newest first. */
  async findUnfinishedCancelRequest(orderId: string, client: PoolClient): Promise<{ actor: AuditActor; before: unknown } | null> {
    const result = await query<{ actor: AuditActor; before: unknown }>(
      `SELECT jsonb_build_object('id', r.actor_id, 'email', r.actor_email, 'role', r.actor_role) AS actor, r.before FROM admin_audit_log r
       WHERE r.entity_type = 'order' AND r.entity_id = $1 AND r.action = 'order.cancel_requested'
         AND NOT EXISTS (
           SELECT 1 FROM admin_audit_log d
           WHERE d.entity_type = 'order' AND d.entity_id = $1 AND d.action = 'order.status_changed' AND d.after->>'status' = 'cancelled')
       ORDER BY r.created_at DESC LIMIT 1`,
      [orderId],
      client,
    );
    return result.rows[0] ?? null;
  }
}

export const adminAuditRepository = new AdminAuditRepository();
