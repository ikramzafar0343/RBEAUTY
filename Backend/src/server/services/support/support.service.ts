import { AppError } from "@/lib/app-error";
import { withTransaction } from "@/server/database/query";
import { type ConversationRow, supportRepository } from "@/server/database/repositories/support/support.repository";
import { supportConfigRepository } from "@/server/database/repositories/support/support-config.repository";
import { runAssistant } from "@/server/services/support/support-assistant.service";
import { attachmentPayload, storeSupportFile } from "@/server/services/support/support-files";
import { handOff } from "@/server/services/support/support-handoff";
import {
  attachmentView,
  conversationView,
  hashVisitorToken,
  loadMessages,
  newVisitorToken,
} from "@/server/services/support/support-views";
import { DEFAULT_QUICK_REPLIES, NAVIGATION_INTENTS } from "@/server/support/assistant-engine";

const STAFF_STATUSES = new Set(["waiting", "assigned", "waiting_customer"]);
/** A finished chat is history: the visitor's next message starts a new conversation with the assistant. */
const FINISHED_STATUSES = new Set(["resolved", "closed"]);

type Visitor = { token: string | undefined };

async function conversationFor(visitor: Visitor): Promise<ConversationRow | null> {
  return visitor.token ? supportRepository.findForVisitor(hashVisitorToken(visitor.token)) : null;
}

/**
 * The visitor's open conversation, or a new one. After a resolved/closed chat the new one keeps
 * the same visitor token and contact details; a first-time visitor gets a fresh token (returned once).
 */
async function ensureConversation(visitor: Visitor): Promise<{ conversation: ConversationRow; issuedToken: string | null }> {
  const existing = await conversationFor(visitor);
  if (existing && !FINISHED_STATUSES.has(existing.status)) {
    return { conversation: existing, issuedToken: null };
  }
  const reuse = existing && visitor.token ? visitor.token : null;
  const token = reuse ?? newVisitorToken();
  const contact = existing
    ? { name: existing.customer_name, email: existing.customer_email, phone: existing.customer_phone }
    : { name: "", email: "", phone: "" };
  const id = await supportRepository.create(hashVisitorToken(token), contact);
  const created = await supportRepository.findById(id);
  if (!created) {
    throw new Error("Support conversation vanished after insert");
  }
  return { conversation: created, issuedToken: reuse ? null : token };
}

async function state(conversationId: string, after: string | undefined, issuedToken: string | null = null) {
  const conversation = await supportRepository.findById(conversationId);
  if (!conversation) {
    throw AppError.notFound("Chat not found");
  }
  return { conversation: conversationView(conversation), messages: await loadMessages(conversationId, after, false), visitorToken: issuedToken };
}

function requireConversation(conversation: ConversationRow | null): ConversationRow {
  if (!conversation) {
    throw AppError.notFound("Start a chat first");
  }
  return conversation;
}

export const supportService = {
  async config() {
    const settings = await supportConfigRepository.settings();
    return {
      widgetEnabled: settings.widget_enabled,
      assistantEnabled: settings.assistant_enabled,
      greeting: settings.greeting,
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  },

  async poll(visitor: Visitor, after: string | undefined) {
    const conversation = await conversationFor(visitor);
    return conversation ? state(conversation.id, after) : { conversation: null, messages: [], visitorToken: null };
  },

  /**
   * Stores the customer's message (idempotent per clientMessageId), then — only while the
   * assistant owns the chat — answers outside the transaction and hands off when the assistant
   * asks for a person or the question limit is reached.
   */
  async send(visitor: Visitor, input: { clientMessageId: string; body: string; attachmentIds: string[]; after?: string | undefined }) {
    const settings = await supportConfigRepository.settings();
    if (!settings.widget_enabled) {
      throw AppError.unprocessable("Chat is switched off right now. Please use the contact page.");
    }
    const { conversation, issuedToken } = await ensureConversation(visitor);
    const stored = await withTransaction(async (client) => {
      const locked = requireConversation(await supportRepository.findById(conversation.id, client, { forUpdate: true }));
      const message = await supportRepository.insertMessage(
        { conversationId: locked.id, clientMessageId: input.clientMessageId, author: "customer", body: input.body },
        client,
      );
      if (!message) {
        return { askAssistant: false };
      }
      await supportRepository.attachToMessage(input.attachmentIds, locked.id, message.id, "customer", client);
      const now = new Date();
      const reopened = locked.status === "resolved" || locked.status === "closed";
      const nextStatus = locked.status === "waiting_customer" ? "assigned" : reopened ? (locked.assigned_to ? "assigned" : "bot") : locked.status;
      await supportRepository.patch(locked.id, { status: nextStatus, last_message_at: now, last_customer_message_at: now, customer_read_at: now }, client);
      if (nextStatus !== "bot") {
        return { askAssistant: false };
      }
      if (!settings.assistant_enabled) {
        await handOff({ ...locked, status: "bot" }, "assistant_off", client);
        return { askAssistant: false };
      }
      return { askAssistant: input.body.length > 0 };
    });

    if (stored.askAssistant) {
      const outcome = await runAssistant(input.body, settings);
      await withTransaction(async (client) => {
        const locked = requireConversation(await supportRepository.findById(conversation.id, client, { forUpdate: true }));
        if (locked.status !== "bot") {
          return;
        }
        const { reply } = outcome;
        const payload =
          reply.kind === "answer"
            ? {
                intent: reply.intent,
                products: reply.products ?? [],
                order: reply.order ?? null,
                quickReplies: reply.quickReplies ?? [],
                link: reply.link ?? null,
              }
            : reply.kind === "unmatched"
              ? { intent: "unmatched", quickReplies: reply.quickReplies }
              : { intent: "handoff" };
        await supportRepository.insertMessage(
          { conversationId: locked.id, clientMessageId: null, author: "assistant", body: reply.body, payload: { ...payload, ai: outcome.aiUsed } },
          client,
        );
        // Finder steps ("which category?") guide the customer and don't use up the hand-off limit.
        const guided = reply.kind === "answer" && NAVIGATION_INTENTS.has(reply.intent);
        const count = locked.bot_message_count + (guided ? 0 : 1);
        await supportRepository.patch(
          locked.id,
          {
            bot_message_count: count,
            last_message_at: new Date(),
            ...(reply.kind === "answer" && reply.order ? { verified_order_number: reply.order.orderNumber } : {}),
          },
          client,
        );
        if (reply.kind === "unmatched") {
          await supportRepository.logUnmatched(locked.id, input.body, client);
        }
        if (reply.kind === "handoff") {
          await handOff({ ...locked, bot_message_count: count }, reply.reason, client);
        } else if (count >= settings.handoff_threshold) {
          await handOff({ ...locked, bot_message_count: count }, "threshold", client);
        }
      });
    }
    return state(conversation.id, input.after, issuedToken);
  },

  async requestPerson(visitor: Visitor, after: string | undefined) {
    const conversation = (await ensureConversation(visitor));
    await withTransaction(async (client) => {
      const locked = requireConversation(await supportRepository.findById(conversation.conversation.id, client, { forUpdate: true }));
      await handOff(locked, "requested", client);
    });
    return state(conversation.conversation.id, after, conversation.issuedToken);
  },

  /** "Did this solve it?" — yes resolves the chat, no hands it to staff. */
  async solved(visitor: Visitor, solved: boolean, after: string | undefined) {
    const conversation = requireConversation(await conversationFor(visitor));
    await withTransaction(async (client) => {
      const locked = requireConversation(await supportRepository.findById(conversation.id, client, { forUpdate: true }));
      if (locked.status !== "bot") {
        return;
      }
      if (solved) {
        await supportRepository.patch(locked.id, { status: "resolved", resolved_by: "customer" }, client);
      } else {
        await handOff(locked, "unsolved", client);
      }
    });
    return state(conversation.id, after);
  },

  /** Customer leaves the chat (any open status): it is resolved, and their next message goes to the assistant. */
  async end(visitor: Visitor, after: string | undefined) {
    const conversation = requireConversation(await conversationFor(visitor));
    await withTransaction(async (client) => {
      const locked = requireConversation(await supportRepository.findById(conversation.id, client, { forUpdate: true }));
      if (FINISHED_STATUSES.has(locked.status)) {
        return;
      }
      await supportRepository.patch(locked.id, { status: "resolved", resolved_by: "customer", last_message_at: new Date() }, client);
      await supportRepository.insertMessage(
        { conversationId: locked.id, clientMessageId: null, author: "system", body: "Chat ended by the customer." },
        client,
      );
    });
    return state(conversation.id, after);
  },

  async contact(visitor: Visitor, input: { name: string; email: string; phone: string }) {
    const { conversation, issuedToken } = await ensureConversation(visitor);
    await withTransaction(async (client) => {
      await supportRepository.patch(conversation.id, { customer_name: input.name, customer_email: input.email, customer_phone: input.phone }, client);
    });
    return state(conversation.id, undefined, issuedToken);
  },

  async rate(visitor: Visitor, input: { rating: "good" | "bad"; comment: string }) {
    const conversation = requireConversation(await conversationFor(visitor));
    await withTransaction(async (client) => {
      await supportRepository.patch(conversation.id, { rating: input.rating, rating_comment: input.comment }, client);
    });
    return { ok: true };
  },

  async markRead(visitor: Visitor) {
    const conversation = await conversationFor(visitor);
    if (conversation) {
      await withTransaction(async (client) => {
        await supportRepository.patch(conversation.id, { customer_read_at: new Date() }, client);
      });
    }
    return { ok: true };
  },

  async upload(visitor: Visitor, input: { fileName: string; mimeType: string; data: string }) {
    const { conversation, issuedToken } = await ensureConversation(visitor);
    const file = await storeSupportFile(input);
    const row = await supportRepository.insertAttachment({ conversationId: conversation.id, uploadedBy: "customer", ...file });
    return { attachment: attachmentView(row), conversationId: conversation.id, visitorToken: issuedToken };
  },

  /** File bytes for the visitor that owns the conversation. */
  async attachment(visitor: Visitor, id: string) {
    const row = await supportRepository.findAttachment(id);
    const owner = row && visitor.token ? await supportRepository.findForVisitor(hashVisitorToken(visitor.token), row.conversation_id) : null;
    if (!row || !owner) {
      throw AppError.notFound("Attachment not found");
    }
    return attachmentPayload(row);
  },

  isWithStaff(status: string): boolean {
    return STAFF_STATUSES.has(status);
  },
};
