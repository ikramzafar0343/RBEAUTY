import { setTimeout as sleep } from "node:timers/promises";

import { loadDotEnv } from "@/lib/load-dot-env";
import { logger } from "@/lib/logger";
import { closePool } from "@/server/database/pool";
import { isMailConfigured } from "@/server/mail/mailer";
import { configuredWhatsAppProvider } from "@/server/messaging/whatsapp";
import { runRetention } from "@/server/jobs/retention";
import { DEFAULT_OUTBOX_OPTIONS, processOutboxBatch } from "@/server/notifications/outbox-processor";

/**
 * Background worker (`npm run worker`): delivers outbox notifications and prunes expired rows.
 * Runs as its own process — never inside the API — and stops cleanly on SIGTERM/SIGINT.
 */
loadDotEnv();

const OUTBOX_IDLE_MS = 2_000;
const RETENTION_INTERVAL_MS = 10 * 60 * 1000;
const ERROR_BACKOFF_MS = 5_000;

const controller = new AbortController();

async function pause(ms: number): Promise<void> {
  try {
    await sleep(ms, undefined, { signal: controller.signal });
  } catch {
    // Aborted by shutdown: the loop condition ends the loop.
  }
}

async function outboxLoop(): Promise<void> {
  while (!controller.signal.aborted) {
    try {
      const result = await processOutboxBatch();
      if (result.claimed > 0) {
        logger.info(result, "Outbox batch processed");
      }
      if (result.claimed < DEFAULT_OUTBOX_OPTIONS.limit) {
        await pause(OUTBOX_IDLE_MS);
      }
    } catch (error) {
      logger.error({ err: error instanceof Error ? error.message : String(error) }, "Outbox batch failed");
      await pause(ERROR_BACKOFF_MS);
    }
  }
}

async function retentionLoop(): Promise<void> {
  while (!controller.signal.aborted) {
    try {
      await runRetention();
    } catch (error) {
      logger.error({ err: error instanceof Error ? error.message : String(error) }, "Retention run failed");
    }
    await pause(RETENTION_INTERVAL_MS);
  }
}

function shutdown(signal: string): void {
  if (!controller.signal.aborted) {
    logger.info({ signal }, "Worker shutting down");
    controller.abort();
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

/** Without any channel every notification is marked "skipped": make that loud at startup. */
function reportNotificationChannels(): void {
  const channels = { email: isMailConfigured(), whatsapp: configuredWhatsAppProvider() !== null };
  if (!channels.email && !channels.whatsapp) {
    logger.error(channels, "No notification channel configured: set SMTP_* or WhatsApp variables; order notifications will be skipped");
    return;
  }
  logger.info(channels, "Notification channels");
}

async function main(): Promise<void> {
  logger.info("Worker started (outbox + retention)");
  reportNotificationChannels();
  await Promise.all([outboxLoop(), retentionLoop()]);
  await closePool();
  logger.info("Worker stopped");
}

main().catch((error: unknown) => {
  logger.fatal({ err: error instanceof Error ? error.message : String(error) }, "Worker crashed");
  process.exitCode = 1;
});
