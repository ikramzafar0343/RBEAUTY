import { z } from "zod";

export const OUTBOX_TOPICS = {
  EMAIL: "notification.email",
  WHATSAPP: "notification.whatsapp",
} as const;

const emailPayloadSchema = z.object({
  to: z.string().min(3).max(254),
  subject: z.string().min(1).max(300),
  text: z.string().min(1).max(20_000),
  replyTo: z.string().max(254).nullable(),
});

const whatsAppPayloadSchema = z.object({
  to: z.string().min(3).max(32),
  body: z.string().min(1).max(4_000),
});

export type EmailPayload = z.infer<typeof emailPayloadSchema>;
export type WhatsAppPayload = z.infer<typeof whatsAppPayloadSchema>;

export type OutboxMessage =
  | { readonly topic: typeof OUTBOX_TOPICS.EMAIL; readonly payload: EmailPayload }
  | { readonly topic: typeof OUTBOX_TOPICS.WHATSAPP; readonly payload: WhatsAppPayload };

export type OutboxEntry = OutboxMessage & {
  readonly aggregateType: string;
  readonly aggregateId: string;
  /** Set for a message that must be sent once, e.g. `order:<id>:shipped`. */
  readonly dedupeKey?: string;
};

/** Re-validates a stored payload before delivery; a malformed row is a permanent failure. */
export function parseOutboxMessage(topic: string, payload: unknown): OutboxMessage | null {
  if (topic === OUTBOX_TOPICS.EMAIL) {
    const parsed = emailPayloadSchema.safeParse(payload);
    return parsed.success ? { topic, payload: parsed.data } : null;
  }
  if (topic === OUTBOX_TOPICS.WHATSAPP) {
    const parsed = whatsAppPayloadSchema.safeParse(payload);
    return parsed.success ? { topic, payload: parsed.data } : null;
  }
  return null;
}
