import { randomInt } from "node:crypto";

/** Crockford base32 (no I, L, O, U) — unambiguous when read out over the phone. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const RANDOM_CHARS = 6;

/**
 * `MSF-YYMMDD-XXXXXX`: UTC date + 30 bits from the CSPRNG (~1.07e9 numbers per day). Uniqueness
 * is still enforced by the database; callers retry on the (rare) collision.
 */
export function generateOrderNumber(now: Date = new Date()): string {
  const date = now.toISOString().slice(2, 10).replace(/-/g, "");
  let suffix = "";
  for (let index = 0; index < RANDOM_CHARS; index += 1) {
    suffix += ALPHABET[randomInt(ALPHABET.length)];
  }
  return `MSF-${date}-${suffix}`;
}
