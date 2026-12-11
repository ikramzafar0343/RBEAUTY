import { createHash, randomBytes } from "node:crypto";

import type { AttachmentRow, ConversationRow, MessageRow } from "@/server/database/repositories/support/support.repository";
import { supportRepository } from "@/server/database/repositories/support/support.repository";

export function newVisitorToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashVisitorToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type AttachmentView = { id: string; fileName: string; mimeType: string; sizeBytes: number };

export type MessageView = {
  id: string;
  clientMessageId: string | null;
  author: string;
  staffName: string;
  body: string;
  payload: unknown;
  internal: boolean;
  createdAt: string;
  attachments: AttachmentView[];
};

export type ConversationView = {
  id: string;
  status: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  assigneeName: string | null;
  handoffReason: string | null;
  handoffSummary: string | null;
  verifiedOrderNumber: string | null;
  rating: string | null;
  ratingComment: string | null;
  botMessageCount: number;
  lastMessageAt: string;
  staffReadAt: string | null;
  customerReadAt: string | null;
  createdAt: string;
  version: number;
};

function attachmentView(row: AttachmentRow): AttachmentView {
  return { id: row.id, fileName: row.file_name, mimeType: row.mime_type, sizeBytes: row.size_bytes };
}

export function conversationView(row: ConversationRow): ConversationView {
  return {
    id: row.id,
    status: row.status,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    assigneeName: row.assignee_name,
    handoffReason: row.handoff_reason,
    handoffSummary: row.handoff_summary,
    verifiedOrderNumber: row.verified_order_number,
    rating: row.rating,
    ratingComment: row.rating_comment,
    botMessageCount: row.bot_message_count,
    lastMessageAt: row.last_message_at.toISOString(),
    staffReadAt: row.staff_read_at?.toISOString() ?? null,
    customerReadAt: row.customer_read_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
    version: row.version,
  };
}

/** Messages after a cursor with their attachments; staff also see internal notes. */
export async function loadMessages(conversationId: string, afterId: string | undefined, includeInternal: boolean): Promise<MessageView[]> {
  const rows: MessageRow[] = await supportRepository.listMessages(conversationId, { afterId, includeInternal });
  const attachments = await supportRepository.listAttachments(rows.map((row) => row.id));
  return rows.map((row) => ({
    id: row.id,
    clientMessageId: row.client_message_id,
    author: row.author,
    staffName: row.staff_name,
    body: row.body,
    payload: row.payload,
    internal: row.internal,
    createdAt: row.created_at.toISOString(),
    attachments: attachments.filter((item) => item.message_id === row.id).map(attachmentView),
  }));
}

export { attachmentView };
