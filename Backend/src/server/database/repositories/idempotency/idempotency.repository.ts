import type { PoolClient } from "pg";

import { domainErrors } from "@/lib/domain-errors";
import { mapPgError } from "@/server/database/map-pg-error";
import { query } from "@/server/database/query";

export const IDEMPOTENCY_SCOPES = {
  ORDER_CREATE: "order.create",
} as const;

export type IdempotencyScope = (typeof IDEMPOTENCY_SCOPES)[keyof typeof IDEMPOTENCY_SCOPES];

export type IdempotencyClaim =
  | { readonly kind: "claimed" }
  | { readonly kind: "existing"; readonly requestHash: string; readonly responseBody: unknown };

type ExistingRow = { request_hash: string; response_body: unknown };

const LOCK_NOT_AVAILABLE = "55P03";
const TRANSACTION_REPLAYABLE = new Set(["40001", "40P01"]);

function sqlState(error: unknown): unknown {
  return typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
}

export class IdempotencyRepository {
  /**
   * Atomically claims (scope, key) for this transaction. An expired row is treated as absent and
   * overwritten in the same statement; a live row is locked (ON CONFLICT DO UPDATE locks it even
   * when its WHERE is false), so the follow-up read always finds it. A concurrent uncommitted
   * owner makes this wait up to the transaction's lock_timeout, then reports "in progress".
   */
  async claim(
    input: { scope: IdempotencyScope; key: string; requestHash: string; expiresAt: Date },
    client: PoolClient,
  ): Promise<IdempotencyClaim> {
    let claimed: boolean;
    try {
      const result = await client.query(
        `INSERT INTO idempotency_key (scope, key_value, request_hash, response_body, expires_at)
         VALUES ($1, $2, $3, '{}'::jsonb, $4)
         ON CONFLICT (scope, key_value) DO UPDATE SET
           request_hash = EXCLUDED.request_hash,
           response_body = EXCLUDED.response_body,
           expires_at = EXCLUDED.expires_at,
           created_at = NOW()
         WHERE idempotency_key.expires_at <= NOW()
         RETURNING key_value`,
        [input.scope, input.key, input.requestHash, input.expiresAt],
      );
      claimed = (result.rowCount ?? 0) === 1;
    } catch (error) {
      const code = sqlState(error);
      if (code === LOCK_NOT_AVAILABLE) {
        throw domainErrors.idempotencyInProgress();
      }
      if (typeof code === "string" && TRANSACTION_REPLAYABLE.has(code)) {
        throw error;
      }
      mapPgError(error);
    }
    if (claimed) {
      return { kind: "claimed" };
    }
    const existing = await query<ExistingRow>(
      `SELECT request_hash, response_body FROM idempotency_key WHERE scope = $1 AND key_value = $2`,
      [input.scope, input.key],
      client,
    );
    const row = existing.rows[0];
    if (!row) {
      throw new Error("Idempotency row locked by ON CONFLICT is not visible");
    }
    return { kind: "existing", requestHash: row.request_hash, responseBody: row.response_body };
  }

  async complete(
    input: { scope: IdempotencyScope; key: string; responseBody: unknown },
    client: PoolClient,
  ): Promise<void> {
    const result = await query(
      `UPDATE idempotency_key SET response_body = $3::jsonb WHERE scope = $1 AND key_value = $2`,
      [input.scope, input.key, JSON.stringify(input.responseBody)],
      client,
    );
    if ((result.rowCount ?? 0) !== 1) {
      throw new Error("Idempotency record disappeared before completion");
    }
  }
}

export const idempotencyRepository = new IdempotencyRepository();
