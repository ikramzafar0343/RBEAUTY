import { query } from "@/server/database/query";
import { READY_TO_PACK } from "@/server/database/repositories/order/order-summary.queries";

export type DeliveryCounts = { topic: string; failed: number; skipped: number; stuck: number };

/** Count queries behind the admin alert badges; each is served by an index. */
export class AdminAlertsRepository {
  /** New orders to pack; the same rule as "to fulfil" on the dashboard. */
  async ordersToFulfil(): Promise<number> {
    const result = await query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM sales_order
       WHERE status = 'pending' AND deleted_at IS NULL AND ${READY_TO_PACK}`,
    );
    return result.rows[0]?.count ?? 0;
  }

  async newMessages(): Promise<number> {
    const result = await query<{ count: number }>("SELECT COUNT(*)::int AS count FROM contact_message WHERE status = 'new'");
    return result.rows[0]?.count ?? 0;
  }

  /** Chats waiting for someone, or with a customer message no staff member has read. */
  async chatsToAnswer(): Promise<number> {
    const result = await query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM support_conversation
       WHERE status = 'waiting'
          OR (status IN ('assigned', 'waiting_customer') AND last_customer_message_at IS NOT NULL
              AND (staff_read_at IS NULL OR last_customer_message_at > staff_read_at))`,
    );
    return result.rows[0]?.count ?? 0;
  }

  /** Notifications given up on or skipped in the last `days`, and ones overdue by 15 minutes (worker stopped). */
  async undelivered(days: number): Promise<DeliveryCounts[]> {
    const result = await query<DeliveryCounts>(
      `SELECT topic,
              COUNT(*) FILTER (WHERE status = 'dead')::int AS failed,
              COUNT(*) FILTER (WHERE status = 'skipped')::int AS skipped,
              COUNT(*) FILTER (WHERE status = 'pending')::int AS stuck
       FROM outbox
       WHERE (status IN ('skipped', 'dead') AND processed_at > NOW() - make_interval(days => $1))
          OR (status = 'pending' AND available_at < NOW() - interval '15 minutes')
       GROUP BY topic`,
      [days],
    );
    return result.rows;
  }
}

export const adminAlertsRepository = new AdminAlertsRepository();
