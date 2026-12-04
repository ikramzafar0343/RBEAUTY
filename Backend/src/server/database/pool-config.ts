import { readFileSync } from "node:fs";

import type pg from "pg";

import type { Env } from "@/lib/env";

/**
 * Session settings every pooled connection starts with (rules §16/§24). lock_timeout stays
 * below statement_timeout so a blocked statement fails on the lock first; an abandoned
 * transaction is cut off before it can pin locks and a pool slot.
 */
export function sessionOptions(env: Env, statementTimeoutMs: number = env.PG_STATEMENT_TIMEOUT_MS): string {
  return [
    `-c statement_timeout=${statementTimeoutMs}`,
    `-c lock_timeout=${env.PG_LOCK_TIMEOUT_MS}`,
    `-c idle_in_transaction_session_timeout=${env.PG_IDLE_IN_TRANSACTION_TIMEOUT_MS}`,
  ].join(" ");
}

/** `PG_SSL=require` verifies the server certificate (system CAs or PG_SSL_CA_FILE). */
export function sslConfig(env: Env): pg.ClientConfig["ssl"] {
  if (env.PG_SSL === "disable") {
    return false;
  }
  return {
    rejectUnauthorized: true,
    ...(env.PG_SSL_CA_FILE ? { ca: readFileSync(env.PG_SSL_CA_FILE, "utf8") } : {}),
  };
}
