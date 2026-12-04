import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import pg from "pg";

import { type Env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { sslConfig } from "@/server/database/pool-config";

/**
 * Versioned SQL migrations (rules §17):
 * - one runner at a time, serialised with a PostgreSQL advisory lock;
 * - each file runs in its own transaction unless it starts with `-- migrate:no-transaction`
 *   (needed for CREATE INDEX CONCURRENTLY);
 * - the ledger stores a SHA-256 of every applied file; an edited or deleted applied file is
 *   drift and stops the deploy.
 */
const ADVISORY_LOCK_KEY = 7_354_220_118;
const LOCK_WAIT_MS = 120_000;
const DDL_LOCK_TIMEOUT = "5s";
const NO_TRANSACTION_MARKER = /^\s*--\s*migrate:no-transaction\b/;

export type MigrationFile = { readonly filename: string; readonly sql: string; readonly checksum: string };

export type DriftIssue = { readonly filename: string; readonly problem: "modified" | "missing" };

export type MigrationReport = {
  readonly applied: readonly string[];
  readonly pending: readonly string[];
  readonly drift: readonly DriftIssue[];
};

export class MigrationDriftError extends Error {
  constructor(readonly drift: readonly DriftIssue[]) {
    super(`Migration drift: ${drift.map((issue) => `${issue.filename} (${issue.problem})`).join(", ")}`);
    this.name = "MigrationDriftError";
  }
}

export function migrationChecksum(sql: string): string {
  // Normalise line endings so a Windows checkout does not look like drift.
  return createHash("sha256").update(sql.replace(/\r\n/g, "\n"), "utf8").digest("hex");
}

export async function readMigrationFiles(directory: string): Promise<MigrationFile[]> {
  const names = (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort();
  return Promise.all(
    names.map(async (filename) => {
      const sql = await readFile(path.join(directory, filename), "utf8");
      return { filename, sql, checksum: migrationChecksum(sql) };
    }),
  );
}

async function acquireLock(client: pg.Client): Promise<void> {
  const deadline = Date.now() + LOCK_WAIT_MS;
  for (;;) {
    const result = await client.query<{ locked: boolean }>("SELECT pg_try_advisory_lock($1) AS locked", [ADVISORY_LOCK_KEY]);
    if (result.rows[0]?.locked) {
      return;
    }
    if (Date.now() > deadline) {
      throw new Error("Timed out waiting for the migration advisory lock (another runner is active)");
    }
    logger.info("Waiting for another migration runner to finish");
    await delay(1_000);
  }
}

async function ensureLedger(client: pg.Client): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migration (
      filename text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT NOW()
    )`);
  await client.query("ALTER TABLE schema_migration ADD COLUMN IF NOT EXISTS checksum text");
  await client.query("ALTER TABLE schema_migration ADD COLUMN IF NOT EXISTS execution_ms integer");
}

async function compareLedger(client: pg.Client, files: readonly MigrationFile[]): Promise<{ drift: DriftIssue[]; done: Set<string> }> {
  const byName = new Map(files.map((file) => [file.filename, file]));
  const rows = await client.query<{ filename: string; checksum: string | null }>(
    "SELECT filename, checksum FROM schema_migration ORDER BY filename",
  );
  const drift: DriftIssue[] = [];
  for (const row of rows.rows) {
    const file = byName.get(row.filename);
    if (!file) {
      drift.push({ filename: row.filename, problem: "missing" });
    } else if (row.checksum === null) {
      // Applied by the pre-checksum runner: record today's content as the baseline.
      await client.query("UPDATE schema_migration SET checksum = $2 WHERE filename = $1", [row.filename, file.checksum]);
      logger.info({ filename: row.filename }, "Recorded baseline checksum for applied migration");
    } else if (row.checksum !== file.checksum) {
      drift.push({ filename: row.filename, problem: "modified" });
    }
  }
  return { drift, done: new Set(rows.rows.map((row) => row.filename)) };
}

async function applyFile(client: pg.Client, file: MigrationFile): Promise<void> {
  const started = Date.now();
  const inTransaction = !NO_TRANSACTION_MARKER.test(file.sql);
  try {
    if (inTransaction) {
      await client.query("BEGIN");
      await client.query(`SET LOCAL lock_timeout = '${DDL_LOCK_TIMEOUT}'`);
    }
    await client.query(file.sql);
    await client.query("INSERT INTO schema_migration (filename, checksum, execution_ms) VALUES ($1, $2, $3)", [
      file.filename,
      file.checksum,
      Date.now() - started,
    ]);
    if (inTransaction) {
      await client.query("COMMIT");
    }
  } catch (error) {
    if (inTransaction) {
      await client.query("ROLLBACK");
    }
    throw new Error(`Migration ${file.filename} failed: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    });
  }
  logger.info({ filename: file.filename, ms: Date.now() - started }, "Applied migration");
}

export type RunMigrationsOptions = {
  readonly env: Env;
  readonly directory: string;
  /** "fail": drift aborts (deploy/CI). "warn": drift is logged and pending files still run (local dev boot). */
  readonly onDrift: "fail" | "warn";
  /** Report only; apply nothing. */
  readonly dryRun?: boolean;
};

export async function runMigrations(options: RunMigrationsOptions): Promise<MigrationReport> {
  const files = await readMigrationFiles(options.directory);
  const client = new pg.Client({
    connectionString: options.env.DATABASE_MIGRATE_URL,
    application_name: "rbeauty-migrate",
    ssl: sslConfig(options.env),
    // DDL may legitimately run long; lock waits are bounded per migration instead.
    options: "-c statement_timeout=0",
  });
  await client.connect();
  try {
    await acquireLock(client);
    try {
      await ensureLedger(client);
      const { drift, done } = await compareLedger(client, files);
      if (drift.length > 0) {
        const error = new MigrationDriftError(drift);
        if (options.onDrift === "fail") {
          throw error;
        }
        logger.error({ drift }, error.message);
      }
      const pending = files.filter((file) => !done.has(file.filename));
      const applied: string[] = [];
      if (!options.dryRun) {
        for (const file of pending) {
          await applyFile(client, file);
          applied.push(file.filename);
        }
      }
      return { applied, pending: pending.map((file) => file.filename), drift };
    } finally {
      await client.query("SELECT pg_advisory_unlock($1)", [ADVISORY_LOCK_KEY]);
    }
  } finally {
    await client.end();
  }
}
