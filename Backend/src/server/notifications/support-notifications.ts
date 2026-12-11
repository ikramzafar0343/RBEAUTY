import { brandName } from "@/constants/brand";
import { getEnv } from "@/lib/env";
import { shopWhatsAppDigits } from "@/server/notifications/order-messages";
import { OUTBOX_TOPICS, type OutboxEntry } from "@/server/notifications/outbox-messages";

/** Rendered once and written to the outbox inside the support transaction. */
export function handoffNotifications(input: {
  conversationId: string;
  customerName: string;
  customerEmail: string;
  reason: string;
  summary: string;
}): OutboxEntry[] {
  const env = getEnv();
  const aggregate = { aggregateType: "support_conversation", aggregateId: input.conversationId } as const;
  const link = `${env.APP_URL.replace(/\/$/, "")}/admin/support?c=${input.conversationId}`;
  const who = input.customerName || input.customerEmail || "A visitor";
  const entries: OutboxEntry[] = [
    {
      ...aggregate,
      topic: OUTBOX_TOPICS.EMAIL,
      payload: {
        to: env.SUPPORT_EMAIL,
        subject: `${brandName} live chat: ${who} is waiting`,
        text: `${who} asked for a person (${input.reason}).\n\n${input.summary}\n\nOpen the chat: ${link}`,
        replyTo: input.customerEmail || null,
      },
    },
  ];
  const digits = shopWhatsAppDigits();
  if (digits) {
    entries.push({ ...aggregate, topic: OUTBOX_TOPICS.WHATSAPP, payload: { to: digits, body: `${brandName} live chat: ${who} is waiting. ${link}` } });
  }
  return entries;
}

export function staffReplyEmail(input: { conversationId: string; to: string; customerName: string; staffName: string; body: string }): OutboxEntry {
  const env = getEnv();
  const preview = input.body.length > 600 ? `${input.body.slice(0, 600)}…` : input.body;
  return {
    aggregateType: "support_conversation",
    aggregateId: input.conversationId,
    topic: OUTBOX_TOPICS.EMAIL,
    payload: {
      to: input.to,
      subject: `${brandName} support replied to your chat`,
      text:
        `Hi ${input.customerName || "there"},\n\n${input.staffName || "Our team"} replied:\n\n${preview}\n\n` +
        `Open ${env.APP_URL.replace(/\/$/, "")} and tap the chat button to continue the conversation.\n\n${brandName} support`,
      replyTo: env.SUPPORT_EMAIL,
    },
  };
}
