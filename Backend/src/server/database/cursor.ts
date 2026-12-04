import { AppError } from "@/lib/app-error";
import type { Pagination } from "@/types/api";

/**
 * `total`/`totalPages` are exact for page-number requests and null for keyset (cursor) requests,
 * which skip the COUNT(*) so deep pages cost the same as the first one.
 */
export function paginate(page: number, limit: number, total: number | null, nextCursor: string | null): Pagination {
  return {
    page,
    limit,
    total,
    totalPages: total === null ? null : Math.ceil(total / limit) || 0,
    hasNext: total === null ? Boolean(nextCursor) : page * limit < total || Boolean(nextCursor),
    hasPrev: page > 1,
    nextCursor,
  };
}

/** Text form of `created_at` (microsecond precision; select it as `created_at::text`). */
export function encodeCursor(createdAtKey: string, id: string): string {
  return Buffer.from(`${createdAtKey}|${id}`, "utf8").toString("base64url");
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Decodes a keyset cursor; a malformed cursor is a 400, never silently ignored. */
const TIMESTAMP = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d{1,6})?[+-]\d{2}(:\d{2})?$/;

export function decodeCursor(cursor: string): { createdAtKey: string; id: string } {
  const [createdAtKey, id] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
  if (!createdAtKey || !TIMESTAMP.test(createdAtKey) || !id || !UUID.test(id)) {
    throw AppError.validation([{ field: "cursor", message: "Invalid cursor" }]);
  }
  return { createdAtKey, id };
}
