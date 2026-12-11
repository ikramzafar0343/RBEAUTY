import type { PoolClient } from "pg";

import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { type ConversationRow, supportRepository } from "@/server/database/repositories/support/support.repository";
import { handoffNotifications } from "@/server/notifications/support-notifications";

export type HandoffReason = "requested" | "complaint" | "threshold" | "assistant_off" | "unsolved";

const REASON_TEXT: Record<HandoffReason, string> = {
  requested: "customer asked for a person",
  complaint: "customer sounds unhappy",
  threshold: "assistant reached its question limit without solving it",
  assistant_off: "assistant is switched off",
  unsolved: "customer said the answer did not help",
};

const CUSTOMER_TEXT =
  "I'm connecting you with our support team now. Someone will reply right here in this chat — you can keep writing or add photos and PDFs meanwhile.";

/**
 * Moves a conversation from the assistant to the staff queue, on the caller's locked transaction:
 * status 'waiting', a summary for staff, one system message, and the staff alert in the outbox.
 * No-op when the conversation is already with staff.
 */
export async function handOff(conversation: ConversationRow, reason: HandoffReason, client: PoolClient): Promise<boolean> {
  if (!["bot", "resolved", "closed"].includes(conversation.status)) {
    return false;
  }
  const recent = await supportRepository.recentCustomerText(conversation.id, 5, client);
  const summary = [
    `Reason: ${REASON_TEXT[reason]}.`,
    `Assistant answered ${conversation.bot_message_count} question(s).`,
    recent.length > 0 ? `Latest from the customer:\n${recent.map((line) => `• ${line.slice(0, 300)}`).join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  await supportRepository.patch(
    conversation.id,
    { status: "waiting", handoff_reason: reason, handoff_summary: summary, resolved_by: null, last_message_at: new Date() },
    client,
  );
  await supportRepository.insertMessage({ conversationId: conversation.id, clientMessageId: null, author: "system", body: CUSTOMER_TEXT }, client);
  await outboxRepository.enqueue(
    handoffNotifications({
      conversationId: conversation.id,
      customerName: conversation.customer_name,
      customerEmail: conversation.customer_email,
      reason: REASON_TEXT[reason],
      summary,
    }),
    client,
  );
  return true;
}
