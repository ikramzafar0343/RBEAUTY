import { brandName } from "@/constants/brand";
import { AppError } from "@/lib/app-error";
import { hmacSha256Hex, timingSafeHexEqual } from "@/lib/crypto";
import { getEnv } from "@/lib/env";
import { accountRepository } from "@/server/database/repositories/account/account.repository";
import { sendMail } from "@/server/mail/mailer";
import { hashPassword, normalizeEmail } from "@/server/services/auth/auth-user";
import { replacePasswordAndRevokeSessions } from "@/server/services/auth/session.service";

const RESET_TTL_MS = 60 * 60 * 1000;

/**
 * Stateless reset token: e-mail, expiry and an HMAC that also covers the current password
 * hash, so the link stops working as soon as the password changes (single use).
 */
export function createPasswordResetToken(email: string, passwordHash: string): string {
  const expires = String(Date.now() + RESET_TTL_MS);
  const encodedEmail = Buffer.from(email, "utf8").toString("base64url");
  const signature = hmacSha256Hex(getEnv().SESSION_SECRET, `${email}|${expires}|${passwordHash}`);
  return `${encodedEmail}.${expires}.${signature}`;
}

export async function requestPasswordReset(email: string): Promise<{ resetPath?: string | undefined }> {
  const account = await accountRepository.findByEmail(normalizeEmail(email));
  if (!account) {
    return {};
  }
  const env = getEnv();
  const resetPath = `/reset-password?token=${encodeURIComponent(createPasswordResetToken(account.email, account.password_hash))}`;
  const sent = await sendMail({
    to: account.email,
    subject: `Reset your ${brandName} password`,
    text: `Use this link to choose a new password. It expires in one hour.\n\n${env.APP_URL}${resetPath}`,
  });
  // Local development without SMTP: hand the link back so the flow can be exercised.
  if (!sent && env.NODE_ENV !== "production") {
    return { resetPath };
  }
  return {};
}

export async function resetPassword(input: { token: string; password: string }): Promise<void> {
  const [encodedEmail, expires, signature] = input.token.split(".");
  if (!encodedEmail || !expires || !signature) {
    throw AppError.unauthenticated("This reset link is not valid");
  }
  if (Number(expires) < Date.now()) {
    throw AppError.expired("This reset link has expired");
  }
  const email = normalizeEmail(Buffer.from(encodedEmail, "base64url").toString("utf8"));
  const account = await accountRepository.findByEmail(email);
  if (!account) {
    throw AppError.unauthenticated("This reset link is not valid");
  }
  const expected = hmacSha256Hex(getEnv().SESSION_SECRET, `${account.email}|${expires}|${account.password_hash}`);
  if (!timingSafeHexEqual(signature, expected)) {
    throw AppError.unauthenticated("This reset link is not valid");
  }
  await replacePasswordAndRevokeSessions(account.id, await hashPassword(input.password));
}
