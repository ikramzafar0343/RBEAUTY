import { randomUUID } from "node:crypto";

import { z } from "zod";

/** Per-intent checkout key (team contract #2): a random UUID v4, never derived from the payload. */
export const idempotencyKeySchema = z.uuidv4();

/** Mint a key when the checkout form is rendered; retries of that form reuse it. */
export function createIdempotencyKey(): string {
  return randomUUID();
}
