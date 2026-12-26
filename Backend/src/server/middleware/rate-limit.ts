import { createHash } from "node:crypto";

import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { rateLimitRepository } from "@/server/database/repositories/rate-limit/rate-limit.repository";
import { recordRateLimited } from "@/server/observability/metrics";
import { ERROR_CODES } from "@/types/api";

/**
 * Shared token-bucket limits, stored in PostgreSQL so every API instance enforces one quota
 * (rules §22). `capacity` is the burst, `refillPerSecond` the sustained rate. Keys are the
 * verified client IP (see client-ip.ts) or a hash of the account identifier, never raw PII.
 *
 * Outage behaviour: if the limiter cannot be consulted the request fails closed with 503.
 */
export type RateLimitRule = { readonly capacity: number; readonly refillPerSecond: number };

function perWindow(count: number, windowSeconds: number): RateLimitRule {
  return { capacity: count, refillPerSecond: count / windowSeconds };
}

const FIXED_POLICIES = {
  /** Requests failing the HMAC check (scanners / misconfigured callers). */
  unsigned: perWindow(20, 60),
  /** Liveness/readiness probes. */
  health: perWindow(120, 60),
  /** Customer password login, per IP. */
  login: perWindow(10, 600),
  /** Customer login attempts per account (hashed e-mail). */
  loginAccount: perWindow(5, 900),
  /** Admin password step, per IP. */
  adminLogin: perWindow(5, 900),
  /** Admin password + passcode attempts per account (hashed e-mail). */
  adminAccount: perWindow(10, 900),
  /** Admin passcode step, per IP (per-challenge counter lives in the account row). */
  adminVerify: perWindow(10, 900),
  register: perWindow(5, 3600),
  forgotPassword: perWindow(5, 3600),
  forgotPasswordAccount: perWindow(3, 3600),
  resetPassword: perWindow(10, 3600),
  contact: perWindow(5, 600),
  newsletter: perWindow(5, 600),
  checkout: perWindow(10, 600),
  /** Checking a promo code before ordering; low, so codes cannot be guessed. */
  promoQuote: perWindow(20, 300),
  orderLookup: perWindow(10, 600),
  /** Opening (or reloading) the card payment step. */
  cardSession: perWindow(20, 600),
  /** Confirmation page, every 3 s while a payment is being confirmed; several shoppers may share an IP. */
  paymentStatus: perWindow(120, 120),
  /** Leaving the card payment step (cancels the unpaid order). */
  cardCancel: perWindow(10, 600),
  /** Storefront product search / suggestions (typed queries): 60/min sustained, burst 30. */
  search: perWindow(30, 30),
  /** Anonymous image upload on the shop: strict, it costs CPU and disk. */
  customLogo: perWindow(3, 300),
  /** Authenticated admin media processing (uploads, hero video, background removal). */
  adminMedia: perWindow(30, 600),
  /** Chat polling (every 3 s while open, 30 s for the badge). */
  supportPoll: perWindow(60, 60),
  /** Chat messages and actions: a fast typist, not a script. */
  supportMessage: perWindow(20, 60),
  /** Chat files: CPU (re-encode) and disk. */
  supportUpload: perWindow(10, 600),
} satisfies Record<string, RateLimitRule>;

export type RateLimitPolicy = keyof typeof FIXED_POLICIES | "signed";

export function rateLimitRule(policy: RateLimitPolicy): RateLimitRule {
  const env = getEnv();
  if (policy === "signed") {
    // General per-IP budget for signed BFF traffic; the per-route policies stay tighter.
    return { capacity: env.RATE_LIMIT_CAPACITY, refillPerSecond: env.RATE_LIMIT_REFILL_PER_SECOND };
  }
  const scale = env.RATE_LIMIT_SCALE ?? (env.NODE_ENV === "development" ? 10 : 1);
  const rule = FIXED_POLICIES[policy];
  return { capacity: Math.max(1, Math.round(rule.capacity * scale)), refillPerSecond: rule.refillPerSecond * scale };
}

/** Stable, non-reversible bucket suffix for account identifiers (e-mail addresses). */
export function accountKey(identifier: string): string {
  return createHash("sha256").update(identifier.trim().toLowerCase(), "utf8").digest("hex").slice(0, 32);
}

export async function enforceRateLimit(policy: RateLimitPolicy, key: string): Promise<void> {
  const rule = rateLimitRule(policy);
  let allowed: boolean;
  try {
    allowed = await rateLimitRepository.consumeToken({
      bucketKey: `${policy}:${key}`,
      capacity: rule.capacity,
      refillPerSecond: rule.refillPerSecond,
    });
  } catch (error) {
    logger.error({ policy, err: error instanceof Error ? error.message : String(error) }, "Rate limiter unavailable");
    throw new AppError("Service temporarily unavailable", 503, ERROR_CODES.SERVICE_UNAVAILABLE, [], 5);
  }
  if (!allowed) {
    recordRateLimited(policy);
    throw AppError.rateLimited(Math.max(1, Math.ceil(1 / rule.refillPerSecond)));
  }
}
