import { loadDotEnv } from "@/lib/load-dot-env";
import { logger } from "@/lib/logger";
import { closePool } from "@/server/database/pool";
import { seedAdmin } from "@/server/services/auth/seed-admin.service";

loadDotEnv();

/** `npm run seed`: create the first admin if missing (never resets an existing password). */
async function main(): Promise<void> {
  try {
    const result = await seedAdmin();
    logger.info({ userId: result.user.id, created: result.created }, "Admin seed completed");
  } finally {
    await closePool();
  }
}

main().catch((error: unknown) => {
  logger.fatal({ err: error instanceof Error ? error.message : String(error) }, "Admin seed failed");
  process.exitCode = 1;
});
