import path from "node:path";
import { fileURLToPath } from "node:url";

import { getEnv } from "@/lib/env";
import { loadDotEnv } from "@/lib/load-dot-env";
import { logger } from "@/lib/logger";
import { type MigrationReport, runMigrations } from "@/server/database/migration-runner";

const directory = path.dirname(fileURLToPath(import.meta.url));

/** `Database/migrations` at the repository root (same depth from `src/` and the compiled `dist/`). */
export function migrationsDirectory(): string {
  return process.env.MIGRATIONS_DIR
    ? path.resolve(process.env.MIGRATIONS_DIR)
    : path.resolve(directory, "../../../../Database/migrations");
}

/** Boot-time migration for local development only (see MIGRATE_ON_BOOT). Drift is logged, not fatal. */
export async function applyMigrationsOnBoot(): Promise<MigrationReport> {
  return runMigrations({ env: getEnv(), directory: migrationsDirectory(), onDrift: "warn" });
}

/**
 * Deploy step: `npm run migrate` (compose one-shot `migrate` service). Exits non-zero on drift
 * or failure. `--check` applies nothing and fails when anything is pending or drifted, for CI
 * and pre-deploy verification.
 */
async function main(argv: readonly string[]): Promise<void> {
  loadDotEnv();
  const check = argv.includes("--check");
  const report = await runMigrations({
    env: getEnv(),
    directory: migrationsDirectory(),
    onDrift: "fail",
    dryRun: check,
  });
  if (check && report.pending.length > 0) {
    logger.error({ pending: report.pending }, "Pending migrations");
    process.exitCode = 1;
    return;
  }
  logger.info({ applied: report.applied, pending: check ? report.pending : [] }, "Migrations up to date");
}

const entryScript = process.argv[1];
const invokedDirectly =
  entryScript !== undefined && path.resolve(fileURLToPath(import.meta.url)) === path.resolve(entryScript);

if (invokedDirectly) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    logger.fatal({ err: error instanceof Error ? error.message : String(error) }, "Migration run failed");
    process.exitCode = 1;
  });
}
