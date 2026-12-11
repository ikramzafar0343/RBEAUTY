import { AppError } from "@/lib/app-error";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository } from "@/server/database/repositories/audit/admin-audit.repository";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { supportConfigRepository } from "@/server/database/repositories/support/support-config.repository";
import { type InboxTab, supportInboxRepository } from "@/server/database/repositories/support/support-inbox.repository";
import { supportRepository } from "@/server/database/repositories/support/support.repository";
import { staffReplyEmail } from "@/server/notifications/support-notifications";
import type { AuthUser } from "@/server/services/auth/auth-user";
import { attachmentPayload, storeSupportFile } from "@/server/services/support/support-files";
import { attachmentView, conversationView, loadMessages } from "@/server/services/support/support-views";

type Staff = AuthUser;

async function mustFind(id: string) {
  const row = await supportRepository.findById(id);
  if (!row) {
    throw AppError.notFound("Conversation not found");
  }
  return row;
}

/** Staff side of live chat. Every state change is audit-logged; replies email the customer via the outbox. */
export const supportAdminService = {
  async list(staff: Staff, input: { tab: InboxTab; search: string }) {
    const rows = await supportInboxRepository.list({ tab: input.tab, staffId: staff.id, search: input.search, limit: 100 });
    return rows.map((row) => ({
      id: row.id,
      customerName: row.customer_name,
      customerEmail: row.customer_email,
      status: row.status,
      assigneeName: row.assignee_name,
      mine: row.assigned_to === staff.id,
      handoffReason: row.handoff_reason,
      lastMessageAt: row.last_message_at.toISOString(),
      preview: (row.last_preview ?? "").slice(0, 140),
      unread: row.unread,
    }));
  },

  async unread() {
    return supportInboxRepository.unreadCount();
  },

  async get(id: string, after: string | undefined) {
    const conversation = await mustFind(id);
    return { conversation: conversationView(conversation), messages: await loadMessages(id, after, true) };
  },

  async markRead(id: string) {
    await withTransaction(async (client) => {
      await supportRepository.patch(id, { staff_read_at: new Date() }, client);
    });
    return { ok: true };
  },

  async claim(staff: Staff, id: string) {
    const before = await mustFind(id);
    if (!(await supportInboxRepository.claim(id, staff.id))) {
      throw AppError.conflict(`${before.assignee_name ?? "Another teammate"} is already handling this chat.`);
    }
    await withTransaction(async (client) => {
      await supportRepository.insertMessage(
        { conversationId: id, clientMessageId: null, author: "system", body: `${staff.name} joined the chat.` },
        client,
      );
      await adminAuditRepository.record(
        { actor: staff, action: "support.claimed", entityType: "support_conversation", entityId: id, before: { assignedTo: before.assigned_to }, after: { assignedTo: staff.id } },
        client,
      );
    });
    return this.get(id, undefined);
  },

  /**
   * Staff reply or internal note (idempotent per clientMessageId). A visible reply claims an
   * unassigned chat, sets "waiting on customer", and queues an email when that is switched on.
   */
  async reply(staff: Staff, id: string, input: { clientMessageId: string; body: string; internal: boolean; attachmentIds: string[] }) {
    const settings = await supportConfigRepository.settings();
    await withTransaction(async (client) => {
      const locked = await supportRepository.findById(id, client, { forUpdate: true });
      if (!locked) {
        throw AppError.notFound("Conversation not found");
      }
      const message = await supportRepository.insertMessage(
        {
          conversationId: id,
          clientMessageId: input.clientMessageId,
          author: "staff",
          body: input.body,
          staffId: staff.id,
          staffName: staff.name,
          internal: input.internal,
        },
        client,
      );
      if (!message) {
        return;
      }
      await supportRepository.attachToMessage(input.attachmentIds, id, message.id, "staff", client);
      if (input.internal) {
        return;
      }
      await supportRepository.patch(
        id,
        {
          status: "waiting_customer",
          assigned_to: locked.assigned_to ?? staff.id,
          resolved_by: null,
          last_message_at: new Date(),
          staff_read_at: new Date(),
        },
        client,
      );
      if (settings.email_on_reply && locked.customer_email) {
        await outboxRepository.enqueue(
          [staffReplyEmail({ conversationId: id, to: locked.customer_email, customerName: locked.customer_name, staffName: staff.name, body: input.body || "(sent a file)" })],
          client,
        );
      }
      await adminAuditRepository.record(
        { actor: staff, action: "support.replied", entityType: "support_conversation", entityId: id, before: { status: locked.status }, after: { status: "waiting_customer", messageId: message.id } },
        client,
      );
    });
    return this.get(id, undefined);
  },

  async setStatus(staff: Staff, id: string, status: "assigned" | "waiting_customer" | "resolved" | "closed") {
    await withTransaction(async (client) => {
      const locked = await supportRepository.findById(id, client, { forUpdate: true });
      if (!locked) {
        throw AppError.notFound("Conversation not found");
      }
      const done = status === "resolved" || status === "closed";
      await supportRepository.patch(
        id,
        { status, resolved_by: done ? "staff" : null, assigned_to: locked.assigned_to ?? staff.id },
        client,
      );
      if (done) {
        await supportRepository.insertMessage(
          { conversationId: id, clientMessageId: null, author: "system", body: "This chat was marked as solved. Write again any time if you need more help." },
          client,
        );
      }
      await adminAuditRepository.record(
        { actor: staff, action: "support.status_changed", entityType: "support_conversation", entityId: id, before: { status: locked.status }, after: { status } },
        client,
      );
    });
    return this.get(id, undefined);
  },

  async upload(id: string, input: { fileName: string; mimeType: string; data: string }) {
    await mustFind(id);
    const file = await storeSupportFile(input);
    return { attachment: attachmentView(await supportRepository.insertAttachment({ conversationId: id, uploadedBy: "staff", ...file })) };
  },

  async attachment(id: string) {
    const row = await supportRepository.findAttachment(id);
    if (!row) {
      throw AppError.notFound("Attachment not found");
    }
    return attachmentPayload(row);
  },
};
