import pg from "pg";

import { getEnv } from "@/lib/env";
import { loadDotEnv } from "@/lib/load-dot-env";
import { logger } from "@/lib/logger";
import { sessionOptions, sslConfig } from "@/server/database/pool-config";

loadDotEnv();

const env = getEnv();

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  application_name: "rbeauty-api",
  max: env.PG_POOL_MAX,
  idleTimeoutMillis: env.PG_IDLE_TIMEOUT_MS,
  connectionTimeoutMillis: env.PG_CONNECTION_TIMEOUT_MS,
  options: sessionOptions(env),
  ssl: sslConfig(env),
});

// An idle client losing its connection emits here; without a listener it would crash the process.
pool.on("error", (error) => {
  logger.error({ err: error.message }, "Idle PostgreSQL client error");
});

export async function closePool(): Promise<void> {
  await pool.end();
}

export async function databaseHealth(): Promise<{ readonly status: "connected" | "disconnected" }> {
  try {
    await pool.query("SELECT 1 AS ok");
    return { status: "connected" };
  } catch (error) {
    logger.warn({ err: error instanceof Error ? error.message : String(error) }, "Database health check failed");
    return { status: "disconnected" };
  }
}
