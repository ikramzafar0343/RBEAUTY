import { query } from "@/server/database/query";

export type InboxTab = "waiting" | "mine" | "open" | "assistant" | "resolved";

export type InboxRow = {
  id: string;
  customer_name: string;
  customer_email: string;
  status: string;
  assigned_to: string | null;
  assignee_name: string | null;
  handoff_reason: string | null;
  last_message_at: Date;
  last_preview: string | null;
  unread: boolean;
};

const TAB_FILTER: Record<InboxTab, string> = {
  waiting: "c.status = 'waiting'",
  mine: "c.assigned_to = $3 AND c.status IN ('assigned', 'waiting_customer', 'waiting')",
  open: "c.status IN ('waiting', 'assigned', 'waiting_customer')",
  assistant: "c.status = 'bot'",
  resolved: "c.status IN ('resolved', 'closed')",
};

/**
 * Staff inbox queries: tab filters are fixed SQL fragments; the search term is a parameter.
 * $1 = limit, $2 = search pattern, $3 = staff id (sent only for the "mine" tab, since Postgres
 * rejects a parameter the statement never references: "could not determine data type").
 */
export class SupportInboxRepository {
  async list(input: { tab: InboxTab; staffId: string; search: string; limit: number }): Promise<InboxRow[]> {
    const pattern = input.search ? `%${input.search.replace(/[\\%_]/g, (char) => `\\${char}`)}%` : null;
    const result = await query<InboxRow>(
      `SELECT c.id, c.customer_name, c.customer_email, c.status, c.assigned_to, a.name AS assignee_name, c.handoff_reason,
              c.last_message_at,
              (SELECT m.body FROM support_message m WHERE m.conversation_id = c.id AND NOT m.internal
                 ORDER BY m.created_at DESC LIMIT 1) AS last_preview,
              (c.last_customer_message_at IS NOT NULL AND (c.staff_read_at IS NULL OR c.last_customer_message_at > c.staff_read_at)
                 AND c.status <> 'bot') AS unread
       FROM support_conversation c LEFT JOIN account a ON a.id = c.assigned_to
       WHERE ${TAB_FILTER[input.tab]}
         AND ($2::text IS NULL OR c.customer_name ILIKE $2 OR c.customer_email ILIKE $2 OR c.customer_phone ILIKE $2
              OR c.verified_order_number ILIKE $2)
       ORDER BY c.last_message_at DESC LIMIT $1`,
      input.tab === "mine" ? [input.limit, pattern, input.staffId] : [input.limit, pattern],
    );
    return result.rows;
  }

  /** Conversations needing staff: waiting for someone, or a customer wrote since staff last read. */
  async unreadCount(): Promise<{ waiting: number; unread: number }> {
    const result = await query<{ waiting: number; unread: number }>(
      `SELECT count(*) FILTER (WHERE status = 'waiting')::int AS waiting,
              count(*) FILTER (WHERE status IN ('waiting', 'assigned', 'waiting_customer')
                AND last_customer_message_at IS NOT NULL
                AND (staff_read_at IS NULL OR last_customer_message_at > staff_read_at))::int AS unread
       FROM support_conversation`,
    );
    return result.rows[0] ?? { waiting: 0, unread: 0 };
  }

  /** Claim guard: only an unassigned conversation (or one already yours) can be taken. */
  async claim(id: string, staffId: string): Promise<boolean> {
    const result = await query(
      `UPDATE support_conversation SET assigned_to = $2,
         status = CASE WHEN status IN ('bot', 'waiting') THEN 'assigned' ELSE status END,
         version = version + 1, updated_at = now()
       WHERE id = $1 AND (assigned_to IS NULL OR assigned_to = $2) AND status NOT IN ('closed')`,
      [id, staffId],
    );
    return (result.rowCount ?? 0) === 1;
  }
}

export const supportInboxRepository = new SupportInboxRepository();
