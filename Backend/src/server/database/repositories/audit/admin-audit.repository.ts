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
}

export const adminAuditRepository = new AdminAuditRepository();
