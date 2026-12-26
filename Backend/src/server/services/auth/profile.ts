import { brandName } from "@/constants/brand";
import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { withTransaction } from "@/server/database/query";
import { accountRepository } from "@/server/database/repositories/account/account.repository";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { sessionRepository } from "@/server/database/repositories/session/session.repository";
import { OUTBOX_TOPICS, type OutboxEntry } from "@/server/notifications/outbox-messages";
import { type AuthUser, normalizeEmail, passwordMatches, toAuthUser } from "@/server/services/auth/auth-user";
import { createSession } from "@/server/services/auth/session.service";

export type ProfileInput = { name: string; email: string; currentPassword?: string | undefined };

/** Told to the address that just lost the account, so a takeover cannot go unnoticed. */
function emailChangedNotice(accountId: string, oldEmail: string, name: string): OutboxEntry {
  const support = getEnv().SUPPORT_EMAIL;
  return {
    topic: OUTBOX_TOPICS.EMAIL,
    aggregateType: "account",
    aggregateId: accountId,
    payload: {
      to: oldEmail,
      subject: `Your ${brandName} account email was changed`,
      text: [
        `Hi ${name},`,
        `The email address of your ${brandName} account was just changed, so this address can no longer be used to sign in.`,
        `If you made this change, there is nothing to do. If you did not, write to ${support} right away.`,
      ].join("\n\n"),
      replyTo: support,
    },
  };
}

/**
 * Name changes need no password. An email change does: the address controls sign-in and password
 * resets. It also revokes every session, notifies the old address, and returns a fresh token.
 */
export async function updateProfile(
  accountId: string,
  input: ProfileInput,
): Promise<{ user: AuthUser; sessionToken: string | null }> {
  const account = await accountRepository.findById(accountId);
  if (!account) {
    throw AppError.notFound("Account not found");
  }
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const emailChanged = email !== normalizeEmail(account.email);
  if (emailChanged) {
    if (!input.currentPassword) {
      throw AppError.validation([{ field: "currentPassword", message: "Enter your current password to change your email." }]);
    }
    if (!(await passwordMatches(account, input.currentPassword))) {
      throw AppError.validation([{ field: "currentPassword", message: "That password is not correct." }]);
    }
    if (await accountRepository.findByEmail(email)) {
      throw AppError.validation([{ field: "email", message: "That email is already used by another account." }]);
    }
  }
  const updated = await withTransaction(async (client) => {
    const row = await accountRepository.updateProfile(accountId, { name, email: emailChanged ? email : account.email }, client);
    if (!row) {
      throw AppError.notFound("Account not found");
    }
    if (emailChanged) {
      await sessionRepository.deleteAllForAccount(accountId, client);
      await outboxRepository.enqueue([emailChangedNotice(accountId, account.email, account.name)], client);
    }
    return row;
  });
  return { user: toAuthUser(updated), sessionToken: emailChanged ? await createSession(accountId) : null };
}
