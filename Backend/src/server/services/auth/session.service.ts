import { randomBytes } from "node:crypto";

import type { PoolClient } from "pg";

import { sha256Hex } from "@/lib/crypto";
import { getEnv } from "@/lib/env";
import { withTransaction } from "@/server/database/query";
import { accountRepository } from "@/server/database/repositories/account/account.repository";
import { sessionRepository } from "@/server/database/repositories/session/session.repository";
import { type AuthUser, toAuthUser } from "@/server/services/auth/auth-user";

/** Opaque random session tokens; only their SHA-256 is stored. */
export async function createSession(accountId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await sessionRepository.insert({
    tokenHash: sha256Hex(token),
    accountId,
    expiresAt: new Date(Date.now() + getEnv().SESSION_TTL_SECONDS * 1000),
  });
  return token;
}

export async function userFromSession(token: string | undefined): Promise<AuthUser | null> {
  if (!token) {
    return null;
  }
  const session = await sessionRepository.findValidByTokenHash(sha256Hex(token));
  if (!session) {
    return null;
  }
  const account = await accountRepository.findById(session.account_id);
  return account ? toAuthUser(account) : null;
}

export async function revokeSession(token: string | undefined): Promise<void> {
  if (token) {
    await sessionRepository.deleteByTokenHash(sha256Hex(token));
  }
}

/** New password and revocation of every existing session commit together. */
export async function replacePasswordAndRevokeSessions(accountId: string, passwordHash: string): Promise<void> {
  await withTransaction(async (client: PoolClient) => {
    await accountRepository.updatePassword(accountId, passwordHash, client);
    await sessionRepository.deleteAllForAccount(accountId, client);
  });
}
