import { logger } from "@/lib/logger";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { deliverMail, isMailConfigured } from "@/server/mail/mailer";
import { configuredWhatsAppProvider, deliverWhatsApp } from "@/server/messaging/whatsapp";
import { PermanentDeliveryError } from "@/server/notifications/delivery-error";
import {
  type EmailPayload,
  OUTBOX_TOPICS,
  parseOutboxMessage,
  type WhatsAppPayload,
} from "@/server/notifications/outbox-messages";

type Channel<T> = {
  readonly isConfigured: () => boolean;
  readonly send: (payload: T, signal: AbortSignal) => Promise<void>;
};

/** Delivery adapters per topic; injectable so integration tests can count real deliveries. */
export type OutboxSenders = {
  readonly email: Channel<EmailPayload>;
  readonly whatsapp: Channel<WhatsAppPayload>;
};

export const defaultOutboxSenders: OutboxSenders = {
  email: {
    isConfigured: isMailConfigured,
    // nodemailer has no AbortSignal support; its connection/greeting/socket timeouts bound the send.
    send: async (payload, signal) => {
      signal.throwIfAborted();
      await deliverMail({ to: payload.to, subject: payload.subject, text: payload.text, replyTo: payload.replyTo ?? undefined });
    },
  },
  whatsapp: {
    isConfigured: () => configuredWhatsAppProvider() !== null,
    send: (payload, signal) => deliverWhatsApp(payload.to, payload.body, signal),
  },
};

export type OutboxBatchOptions = {
  readonly limit: number;
  /** Lease must exceed the send timeout so a live worker never loses its row mid-send. */
  readonly leaseSeconds: number;
  readonly sendTimeoutMs: number;
};

export const DEFAULT_OUTBOX_OPTIONS: OutboxBatchOptions = { limit: 20, leaseSeconds: 60, sendTimeoutMs: 15_000 };

export type OutboxBatchResult = { claimed: number; sent: number; skipped: number; retried: number; dead: number };

const MAX_BACKOFF_SECONDS = 3600;

function backoffSeconds(attempts: number): number {
  const exponential = Math.min(MAX_BACKOFF_SECONDS, 30 * 2 ** Math.max(0, attempts - 1));
  return exponential + Math.floor(Math.random() * 10);
}

function errorText(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

/** Claims one batch and delivers each row at most once per lease; returns per-outcome counts. */
export async function processOutboxBatch(
  senders: OutboxSenders = defaultOutboxSenders,
  options: OutboxBatchOptions = DEFAULT_OUTBOX_OPTIONS,
): Promise<OutboxBatchResult> {
  const result: OutboxBatchResult = { claimed: 0, sent: 0, skipped: 0, retried: 0, dead: 0 };
  const rows = await outboxRepository.claimBatch(options.limit, options.leaseSeconds);
  result.claimed = rows.length;
  for (const row of rows) {
    const message = parseOutboxMessage(row.topic, row.payload);
    if (!message) {
      await outboxRepository.finish(row.id, row.lease_token, "dead", "Malformed outbox payload");
      result.dead += 1;
      logger.error({ outboxId: row.id, topic: row.topic }, "Outbox row has a malformed payload");
      continue;
    }
    const channel = message.topic === OUTBOX_TOPICS.EMAIL ? senders.email : senders.whatsapp;
    if (!channel.isConfigured()) {
      await outboxRepository.finish(row.id, row.lease_token, "skipped", `${message.topic} channel not configured`);
      result.skipped += 1;
      logger.warn({ outboxId: row.id, topic: message.topic }, "Notification skipped: channel not configured");
      continue;
    }
    try {
      const signal = AbortSignal.timeout(options.sendTimeoutMs);
      if (message.topic === OUTBOX_TOPICS.EMAIL) {
        await senders.email.send(message.payload, signal);
      } else {
        await senders.whatsapp.send(message.payload, signal);
      }
      const owned = await outboxRepository.finish(row.id, row.lease_token, "sent", null);
      if (!owned) {
        logger.warn({ outboxId: row.id }, "Outbox lease lost after delivery; row was re-claimed");
      }
      result.sent += 1;
    } catch (error) {
      const permanent = error instanceof PermanentDeliveryError;
      if (permanent || row.attempts >= row.max_attempts) {
        await outboxRepository.finish(row.id, row.lease_token, "dead", errorText(error));
        result.dead += 1;
        logger.error({ outboxId: row.id, topic: row.topic, attempts: row.attempts, err: errorText(error) }, "Outbox row dead");
      } else {
        await outboxRepository.retryLater(row.id, row.lease_token, backoffSeconds(row.attempts), errorText(error));
        result.retried += 1;
        logger.warn({ outboxId: row.id, topic: row.topic, attempts: row.attempts, err: errorText(error) }, "Outbox delivery failed; retry scheduled");
      }
    }
  }
  return result;
}
