import { ROLES } from "@/constants/roles";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { isWeakAdminPasscode, isWeakAdminPassword } from "@/lib/weak-credentials";
import { accountRepository } from "@/server/database/repositories/account/account.repository";
import { type AuthUser, hashPassword, normalizeEmail, toAuthUser } from "@/server/services/auth/auth-user";

/**
 * Creates the first SUPER_ADMIN from SEED_ADMIN_* if that e-mail has no account yet.
 * Insert-only: an existing account (and its password) is never modified, so re-running the
 * seed cannot reset a rotated production password. Production refuses known/weak values.
 */
export async function seedAdmin(): Promise<{ user: AuthUser; created: boolean }> {
  const env = getEnv();
  if (!env.SEED_ADMIN_EMAIL || !env.SEED_ADMIN_PASSWORD || !env.SEED_ADMIN_NAME) {
    throw new Error("SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD and SEED_ADMIN_NAME are required to seed the admin");
  }
  if (env.NODE_ENV === "production") {
    if (isWeakAdminPassword(env.SEED_ADMIN_PASSWORD)) {
      throw new Error(
        "SEED_ADMIN_PASSWORD is a known default or too weak (min 12 chars, 3 of lower/upper/digit/symbol)",
      );
    }
    if (isWeakAdminPasscode(env.ADMIN_PASSCODE)) {
      throw new Error("ADMIN_PASSCODE is a known default or trivially guessable");
    }
  }
  const email = normalizeEmail(env.SEED_ADMIN_EMAIL);
  const existing = await accountRepository.findByEmail(email);
  if (existing) {
    logger.info({ userId: existing.id }, "Seed admin already exists; left unchanged");
    return { user: toAuthUser(existing), created: false };
  }
  const account = await accountRepository.insert({
    name: env.SEED_ADMIN_NAME,
    email,
    passwordHash: await hashPassword(env.SEED_ADMIN_PASSWORD),
    role: ROLES.SUPER_ADMIN,
  });
  logger.info({ userId: account.id }, "Seed admin created");
  return { user: toAuthUser(account), created: true };
}
