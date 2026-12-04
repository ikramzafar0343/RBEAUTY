import { logger } from "@/lib/logger";
import { withTransaction } from "@/server/database/query";
import {
  RETENTION_TARGETS,
  retentionRepository,
  type RetentionTarget,
} from "@/server/database/repositories/retention/retention.repository";

/** Arbitrary but fixed advisory-lock key shared by every worker replica. */
const RETENTION_LOCK_KEY = 0x6d75_7361;
const BATCH_SIZE = 1_000;
/** Upper bound per run so one backlog cannot monopolise the worker. */
const MAX_BATCHES_PER_TARGET = 50;

export type RetentionResult = Partial<Record<RetentionTarget, number>> & { skipped?: true };

/** Deletes expired rows in bounded batches; skips when another worker holds the advisory lock. */
export async function runRetention(): Promise<RetentionResult> {
  const result: RetentionResult = {};
  for (const target of Object.keys(RETENTION_TARGETS) as RetentionTarget[]) {
    let removed = 0;
    for (let batch = 0; batch < MAX_BATCHES_PER_TARGET; batch += 1) {
      const deleted = await withTransaction(async (client) => {
        if (!(await retentionRepository.tryLock(RETENTION_LOCK_KEY, client))) {
          return null;
        }
        return retentionRepository.deleteBatch(target, BATCH_SIZE, client);
      });
      if (deleted === null) {
        logger.info("Retention skipped: another worker holds the lock");
        return { skipped: true };
      }
      removed += deleted;
      if (deleted < BATCH_SIZE) {
        break;
      }
    }
    result[target] = removed;
  }
  logger.info(result, "Retention pruning finished");
  return result;
}
