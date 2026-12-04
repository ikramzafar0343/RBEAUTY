import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { accountRepository,type AccountRow } from "@/server/database/repositories/account/account.repository";
import { type AuthUser, isAdminRole, normalizeEmail, passwordMatches, toAuthUser } from "@/server/services/auth/auth-user";
import { createSession } from "@/server/services/auth/session.service";
import { ERROR_CODES } from "@/types/api";

/**
 * Admin sign-in: password, then the 4-digit passcode against a single-use challenge
 * (team contract #6). Limits: 5 wrong passcodes per challenge, then CHALLENGE_LOCKED;
 * 10 failed password/passcode attempts lock the account for 15 minutes. Per-IP and
 * per-account request rates are limited separately (middleware/rate-limit.ts).
 */
export const MAX_PASSCODE_ATTEMPTS = 5;
const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const LOCKOUT_THRESHOLD = 10;
const LOCKOUT_SECONDS = 15 * 60;

function challengeHash(challengeId: string): string {
  return createHash("sha256").update(challengeId, "utf8").digest("hex");
}

function passcodesMatch(input: string, expected: string): boolean {
  const left = Buffer.from(input.trim());
  const right = Buffer.from(expected.trim());
  return left.length === right.length && timingSafeEqual(left, right);
}

function assertNotLocked(account: AccountRow): void {
  const lockedUntil = account.admin_locked_until?.getTime() ?? 0;
  if (lockedUntil > Date.now()) {
    // Same answer as the per-account rate limit, so a lock does not confirm the account exists.
    throw AppError.rateLimited(Math.ceil((lockedUntil - Date.now()) / 1000));
  }
}

async function recordFailure(account: AccountRow): Promise<void> {
  await accountRepository.recordAdminFailure(account.id, LOCKOUT_THRESHOLD, LOCKOUT_SECONDS);
}

export async function requestAdminLogin(input: { email: string; password: string }): Promise<{ challengeId: string }> {
  const account = await accountRepository.findByEmail(normalizeEmail(input.email));
  if (account) {
    assertNotLocked(account);
  }
  if (!(await passwordMatches(account, input.password)) || !account) {
    if (account && isAdminRole(account.role)) {
      await recordFailure(account);
    }
    throw AppError.unauthenticated("Invalid email or password");
  }
  // Role is revealed only to someone who already proved the password.
  if (!isAdminRole(account.role)) {
    throw AppError.unauthorized("Admin access required");
  }
  const challengeId = randomBytes(24).toString("hex");
  await accountRepository.setAdminChallenge(account.id, {
    challengeHash: challengeHash(challengeId),
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
  logger.info({ userId: account.id }, "Admin passcode challenge issued");
  return { challengeId };
}

export async function verifyAdminPasscode(input: { challengeId: string; otp: string }): Promise<{
  user: AuthUser;
  sessionToken: string;
}> {
  const hash = challengeHash(input.challengeId);
  const account = await accountRepository.findByAdminChallenge(hash);
  if (!account) {
    throw AppError.unauthenticated("Invalid verification session");
  }
  assertNotLocked(account);
  if (!account.admin_login_otp_expires || account.admin_login_otp_expires.getTime() < Date.now()) {
    throw AppError.expired("Passcode session expired");
  }
  if (!passcodesMatch(input.otp, getEnv().ADMIN_PASSCODE)) {
    const attempts = await accountRepository.recordPasscodeFailure(account.id, hash, MAX_PASSCODE_ATTEMPTS);
    await recordFailure(account);
    logger.warn({ userId: account.id, attempts }, "Wrong admin passcode");
    if (attempts === null || attempts >= MAX_PASSCODE_ATTEMPTS) {
      throw new AppError("Too many incorrect passcodes. Sign in again.", 401, ERROR_CODES.CHALLENGE_LOCKED);
    }
    throw AppError.unauthenticated("Invalid passcode");
  }
  if (!(await accountRepository.consumeAdminChallenge(account.id, hash, MAX_PASSCODE_ATTEMPTS))) {
    throw AppError.unauthenticated("Invalid verification session");
  }
  const sessionToken = await createSession(account.id);
  logger.info({ userId: account.id }, "Admin signed in");
  return { user: toAuthUser(account), sessionToken };
}
