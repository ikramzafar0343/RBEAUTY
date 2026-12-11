import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

export type ConversationRow = {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: string;
  resolved_by: string | null;
  bot_message_count: number;
  handoff_reason: string | null;
  handoff_summary: string | null;
  assigned_to: string | null;
  assignee_name: string | null;
  verified_order_number: string | null;
  rating: string | null;
  rating_comment: string | null;
  last_message_at: Date;
  last_customer_message_at: Date | null;
  customer_read_at: Date | null;
  staff_read_at: Date | null;
  created_at: Date;
  version: number;
  unread_for_staff?: number;
};

export type MessageRow = {
  id: string;
  conversation_id: string;
  client_message_id: string | null;
  author: string;
  staff_name: string;
  body: string;
  payload: unknown;
  internal: boolean;
  created_at: Date;
};

export type AttachmentRow = {
  id: string;
  conversation_id: string;
  message_id: string | null;
  uploaded_by: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_name: string;
  created_at: Date;
};

const CONVERSATION_COLUMNS = `c.id, c.customer_name, c.customer_email, c.customer_phone, c.status, c.resolved_by,
  c.bot_message_count, c.handoff_reason, c.handoff_summary, c.assigned_to, a.name AS assignee_name,
  c.verified_order_number, c.rating, c.rating_comment, c.last_message_at, c.last_customer_message_at,
  c.customer_read_at, c.staff_read_at, c.created_at, c.version`;
const FROM_CONVERSATION = `support_conversation c LEFT JOIN account a ON a.id = c.assigned_to`;
const MESSAGE_COLUMNS = `id, conversation_id, client_message_id, author, staff_name, body, payload, internal, created_at`;
const ATTACHMENT_COLUMNS = `id, conversation_id, message_id, uploaded_by, file_name, mime_type, size_bytes, storage_name, created_at`;

/** Columns a conversation patch may set (identifier allowlist; values are always parameters). */
const PATCHABLE = new Set([
  "customer_name",
  "customer_email",
  "customer_phone",
  "status",
  "resolved_by",
  "bot_message_count",
  "handoff_reason",
  "handoff_summary",
  "assigned_to",
  "verified_order_number",
  "rating",
  "rating_comment",
  "last_message_at",
  "last_customer_message_at",
  "customer_read_at",
  "staff_read_at",
]);

export type ConversationPatch = Partial<Record<string, string | number | Date | null>>;

export class SupportRepository {
  async create(visitorTokenHash: string, contact: { name: string; email: string; phone: string }, client?: PoolClient) {
    const result = await query<{ id: string }>(
      `INSERT INTO support_conversation (visitor_token_hash, customer_name, customer_email, customer_phone)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [visitorTokenHash, contact.name, contact.email, contact.phone],
      client,
    );
    const id = result.rows[0]?.id;
    if (!id) {
      throw new Error("support_conversation insert returned no id");
    }
    return id;
  }

  /** Visitor's most recent conversation, or a specific one of theirs. */
  async findForVisitor(visitorTokenHash: string, conversationId?: string | undefined): Promise<ConversationRow | null> {
    const result = await query<ConversationRow>(
      `SELECT ${CONVERSATION_COLUMNS} FROM ${FROM_CONVERSATION}
       WHERE c.visitor_token_hash = $1 AND ($2::uuid IS NULL OR c.id = $2::uuid)
       ORDER BY c.created_at DESC LIMIT 1`,
      [visitorTokenHash, conversationId ?? null],
    );
    return result.rows[0] ?? null;
  }

  async listForVisitor(visitorTokenHash: string): Promise<ConversationRow[]> {
    const result = await query<ConversationRow>(
      `SELECT ${CONVERSATION_COLUMNS} FROM ${FROM_CONVERSATION} WHERE c.visitor_token_hash = $1
       ORDER BY c.created_at DESC LIMIT 20`,
      [visitorTokenHash],
    );
    return result.rows;
  }

  async findById(id: string, client?: PoolClient, options: { forUpdate?: boolean } = {}): Promise<ConversationRow | null> {
    const result = await query<ConversationRow>(
      `SELECT ${CONVERSATION_COLUMNS} FROM ${FROM_CONVERSATION} WHERE c.id = $1${options.forUpdate ? " FOR UPDATE OF c" : ""}`,
      [id],
      client,
    );
    return result.rows[0] ?? null;
  }

  async patch(id: string, patch: ConversationPatch, client: PoolClient, expectedVersion?: number): Promise<boolean> {
    const entries = Object.entries(patch).filter(([, value]) => value !== undefined);
    for (const [column] of entries) {
      if (!PATCHABLE.has(column)) {
        throw new Error(`Refusing to patch support_conversation.${column}`);
      }
    }
    const sets = entries.map(([column], index) => `${column} = $${index + 3}`);
    const result = await query(
      `UPDATE support_conversation SET ${[...sets, "version = version + 1", "updated_at = now()"].join(", ")}
       WHERE id = $1 AND ($2::int IS NULL OR version = $2::int)`,
      [id, expectedVersion ?? null, ...entries.map(([, value]) => value)],
      client,
    );
    return (result.rowCount ?? 0) === 1;
  }

  /** Inserts a message; a repeated client id returns null (already stored). */
  async insertMessage(
    input: {
      conversationId: string;
      clientMessageId: string | null;
      author: "customer" | "assistant" | "staff" | "system";
      body: string;
      staffId?: string | null;
      staffName?: string;
      payload?: unknown;
      internal?: boolean;
    },
    client: PoolClient,
  ): Promise<MessageRow | null> {
    const result = await query<MessageRow>(
      `INSERT INTO support_message (conversation_id, client_message_id, author, body, staff_id, staff_name, payload, internal)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
       ON CONFLICT (conversation_id, client_message_id) DO NOTHING
       RETURNING ${MESSAGE_COLUMNS}`,
      [
        input.conversationId,
        input.clientMessageId,
        input.author,
        input.body,
        input.staffId ?? null,
        input.staffName ?? "",
        input.payload === undefined ? null : JSON.stringify(input.payload),
        input.internal ?? false,
      ],
      client,
    );
    return result.rows[0] ?? null;
  }

  /** Messages after a cursor (created_at, id), oldest first; internal notes only for staff. */
  async listMessages(
    conversationId: string,
    options: { afterId?: string | undefined; includeInternal: boolean; limit?: number },
  ): Promise<MessageRow[]> {
    const result = await query<MessageRow>(
      `SELECT ${MESSAGE_COLUMNS} FROM support_message m
       WHERE m.conversation_id = $1 AND ($3::boolean OR NOT m.internal)
         AND ($2::uuid IS NULL OR (m.created_at, m.id) > (SELECT created_at, id FROM support_message WHERE id = $2::uuid))
       ORDER BY m.created_at ASC, m.id ASC LIMIT $4`,
      [conversationId, options.afterId ?? null, options.includeInternal, options.limit ?? 200],
    );
    return result.rows;
  }

  async recentCustomerText(conversationId: string, limit: number, client?: PoolClient): Promise<string[]> {
    const result = await query<{ body: string }>(
      `SELECT body FROM support_message WHERE conversation_id = $1 AND author = 'customer'
       ORDER BY created_at DESC LIMIT $2`,
      [conversationId, limit],
      client,
    );
    return result.rows.map((row) => row.body).reverse();
  }

  async insertAttachment(
    input: { conversationId: string; uploadedBy: "customer" | "staff"; fileName: string; mimeType: string; sizeBytes: number; storageName: string },
  ): Promise<AttachmentRow> {
    const result = await query<AttachmentRow>(
      `INSERT INTO support_attachment (conversation_id, uploaded_by, file_name, mime_type, size_bytes, storage_name)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${ATTACHMENT_COLUMNS}`,
      [input.conversationId, input.uploadedBy, input.fileName, input.mimeType, input.sizeBytes, input.storageName],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("support_attachment insert returned no row");
    }
    return row;
  }

  /** Links unsent attachments of this conversation (and uploader) to a message. */
  async attachToMessage(ids: readonly string[], conversationId: string, messageId: string, uploadedBy: string, client: PoolClient): Promise<number> {
    if (ids.length === 0) {
      return 0;
    }
    const result = await query(
      `UPDATE support_attachment SET message_id = $3
       WHERE id = ANY($1::uuid[]) AND conversation_id = $2 AND uploaded_by = $4 AND message_id IS NULL`,
      [ids, conversationId, messageId, uploadedBy],
      client,
    );
    return result.rowCount ?? 0;
  }

  async listAttachments(messageIds: readonly string[]): Promise<AttachmentRow[]> {
    if (messageIds.length === 0) {
      return [];
    }
    const result = await query<AttachmentRow>(
      `SELECT ${ATTACHMENT_COLUMNS} FROM support_attachment WHERE message_id = ANY($1::uuid[]) ORDER BY created_at`,
      [messageIds],
    );
    return result.rows;
  }

  async findAttachment(id: string): Promise<AttachmentRow | null> {
    const result = await query<AttachmentRow>(`SELECT ${ATTACHMENT_COLUMNS} FROM support_attachment WHERE id = $1`, [id]);
    return result.rows[0] ?? null;
  }

  /** Runs on the caller's transaction: it holds the conversation row lock this insert's foreign key waits on. */
  async logUnmatched(conversationId: string, question: string, client: PoolClient): Promise<void> {
    await query(`INSERT INTO support_unmatched_question (conversation_id, question) VALUES ($1, $2)`, [conversationId, question.slice(0, 500)], client);
  }
}

export const supportRepository = new SupportRepository();
