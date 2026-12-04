import { spawnSync } from "node:child_process";
import { createServer, type Server } from "node:http";
import path from "node:path";

import { getEnv, migrateOnBoot } from "@/lib/env";
import { loadDotEnv } from "@/lib/load-dot-env";
import { logger } from "@/lib/logger";
import { applyMigrationsOnBoot } from "@/server/database/migrate";
import { closePool, pool } from "@/server/database/pool";
import { handleApiRequest } from "@/server/http/handle-api-request";
import { prerenderHeroOnStartIfNeeded } from "@/server/jobs/prerender-hero-on-start";
import { stopMediaWorker } from "@/server/media/worker/media-jobs";
import { registerPoolMetrics } from "@/server/observability/metrics";
import { assertReady, markDraining } from "@/server/observability/readiness";
import { authService } from "@/server/services/auth/auth.service";

loadDotEnv();

/** A throw/rejection nobody handled leaves the process in an unknown state: log and exit. */
function exitOnFatal(kind: string, error: unknown): void {
  logger.fatal({ err: error instanceof Error ? error : String(error) }, kind);
  process.exit(1);
}

process.on("uncaughtException", (error) => exitOnFatal("Uncaught exception", error));
process.on("unhandledRejection", (reason) => exitOnFatal("Unhandled promise rejection", reason));

async function seedDevelopmentData(): Promise<void> {
  const env = getEnv();
  if (env.SEED_ADMIN_EMAIL && env.SEED_ADMIN_PASSWORD && env.SEED_ADMIN_NAME) {
    const admin = await authService.seedAdmin();
    logger.info({ created: admin.created }, "Seed admin ensured");
  }
  const catalog = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM product");
  if ((catalog.rows[0]?.n ?? 0) === 0) {
    const seeded = spawnSync(process.execPath, [path.resolve("scripts/seed-barber.mjs")], {
      cwd: process.cwd(),
      stdio: "inherit",
    });
    if (seeded.status !== 0) {
      throw new Error(`Catalog seed script exited ${String(seeded.status)}`);
    }
  }
}

async function main(): Promise<void> {
  const env = getEnv();
  if (migrateOnBoot(env)) {
    const report = await applyMigrationsOnBoot();
    logger.info({ applied: report.applied }, "Database migrations complete");
  }
  await assertReady();
  registerPoolMetrics(pool);

  if (env.NODE_ENV === "development") {
    await seedDevelopmentData();
  }

  const server = createServer((req, res) => {
    void handleApiRequest(req, res);
  });
  // Slow-client bounds (rules §7): headers within 10s, the whole request within 60s.
  server.headersTimeout = 10_000;
  server.requestTimeout = 60_000;
  server.keepAliveTimeout = 5_000;
  server.listen(env.API_PORT, env.API_HOST, () => {
    logger.info({ host: env.API_HOST, port: env.API_PORT }, "HTTP API listening");
  });

  // Converts a published plain hero clip once, in the media worker (off the event loop).
  prerenderHeroOnStartIfNeeded().catch((error: unknown) => {
    logger.error({ err: error instanceof Error ? error.message : String(error) }, "Hero cutout conversion failed");
  });

  // Retention (sessions, nonces, rate-limit buckets) runs in jobs/worker.ts, not here.
  bindShutdown(server, env.SHUTDOWN_TIMEOUT_MS);
}

/**
 * SIGTERM/SIGINT: readiness turns 503, the listener stops accepting, in-flight requests get
 * up to SHUTDOWN_TIMEOUT_MS to finish, then the media worker and the pool are closed.
 */
function bindShutdown(server: Server, timeoutMs: number): void {
  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, "Graceful shutdown started");
    markDraining();
    const deadline = setTimeout(() => {
      logger.error({ timeoutMs }, "Shutdown deadline exceeded; closing remaining connections");
      server.closeAllConnections();
      process.exit(1);
    }, timeoutMs);
    deadline.unref();
    server.close(() => {
      void Promise.all([stopMediaWorker(), closePool()])
        .then(() => {
          logger.info("Graceful shutdown complete");
          process.exit(0);
        })
        .catch((error: unknown) => exitOnFatal("Shutdown failed", error));
    });
    server.closeIdleConnections();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((error: unknown) => exitOnFatal("API startup failed", error));
