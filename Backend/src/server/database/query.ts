import { setTimeout as sleep } from "node:timers/promises";

import type { PoolClient, QueryResult, QueryResultRow } from "pg";

import { logger } from "@/lib/logger";
import { mapPgError } from "@/server/database/map-pg-error";
import { pool } from "@/server/database/pool";

export type DbClient = PoolClient;

const SLOW_MS = 200;

/** SQLSTATEs where PostgreSQL rolled back our transaction and a full replay is safe. */
const RETRYABLE_SQLSTATES = new Set(["40001", "40P01"]);
const RETRY_BASE_DELAY_MS = 15;

export type TransactionOptions = {
  /**
   * Whole-transaction replays for serialization failures / deadlocks (§14: max 2).
   * Only pass a value when the closure performs database work exclusively.
   */
  readonly retries?: 0 | 1 | 2;
};

export async function query<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
  client?: PoolClient | undefined,
): Promise<QueryResult<T>> {
  const started = Date.now();
  const runner = client ?? pool;
  try {
    const result = await runner.query<T>(text, params);
    const duration = Date.now() - started;
    if (duration >= SLOW_MS) {
      logger.warn({ duration, queryName: text.split("\n")[0]?.trim() }, "Slow query");
    }
    return result;
  } catch (error) {
    const code = sqlState(error);
    if (client && code && RETRYABLE_SQLSTATES.has(code)) {
      // Inside a transaction: let withTransaction decide whether to replay the whole unit.
      throw error;
    }
    mapPgError(error);
  }
}

function sqlState(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

async function acquire(): Promise<PoolClient> {
  try {
    return await pool.connect();
  } catch (error) {
    mapPgError(error);
  }
}

async function runTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await acquire();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    client.release();
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      // The connection is unusable: destroy it instead of returning it to the pool.
      client.release(rollbackError instanceof Error ? rollbackError : new Error(String(rollbackError)));
      logger.error(
        { err: rollbackError instanceof Error ? rollbackError.message : String(rollbackError) },
        "ROLLBACK failed; connection destroyed",
      );
      throw error;
    }
    client.release();
    throw error;
  }
}

/**
 * Runs `fn` inside BEGIN/COMMIT on one pooled connection. Every statement in `fn` must use the
 * provided client. With `retries`, the whole closure is replayed on 40001/40P01 with jitter.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  const retries = options.retries ?? 0;
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await runTransaction(fn);
    } catch (error) {
      const code = sqlState(error);
      if (attempt >= retries || !code || !RETRYABLE_SQLSTATES.has(code)) {
        if (code && RETRYABLE_SQLSTATES.has(code)) {
          mapPgError(error);
        }
        throw error;
      }
      const delay = RETRY_BASE_DELAY_MS * 2 ** attempt + Math.floor(Math.random() * RETRY_BASE_DELAY_MS);
      logger.warn({ code, attempt: attempt + 1, delay }, "Retrying transaction after serialization failure");
      await sleep(delay);
    }
  }
}
