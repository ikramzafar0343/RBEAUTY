import { ROLES } from "@/constants/roles";
import { AppError } from "@/lib/app-error";
import { accountRepository } from "@/server/database/repositories/account/account.repository";
import { requestAdminLogin, verifyAdminPasscode } from "@/server/services/auth/admin-auth";
import {
  type AuthUser,
  hashPassword,
  isAdminRole,
  normalizeEmail,
  passwordMatches,
  toAuthUser,
} from "@/server/services/auth/auth-user";
import { requestPasswordReset, resetPassword } from "@/server/services/auth/password-reset";
import { seedAdmin } from "@/server/services/auth/seed-admin.service";
import {
  createSession,
  replacePasswordAndRevokeSessions,
  revokeSession,
  userFromSession,
} from "@/server/services/auth/session.service";
import { ERROR_CODES } from "@/types/api";

export type { AuthUser } from "@/server/services/auth/auth-user";

/** Facade used by route handlers; each concern lives in its own module in this folder. */
export class AuthService {
  async register(input: { name: string; email: string; password: string }): Promise<{ user: AuthUser; sessionToken: string }> {
    const email = normalizeEmail(input.email);
    if (await accountRepository.findByEmail(email)) {
      throw AppError.conflict("Email is already registered");
    }
    const account = await accountRepository.insert({
      name: input.name.trim(),
      email,
      passwordHash: await hashPassword(input.password),
      role: ROLES.CUSTOMER,
    });
    return { user: toAuthUser(account), sessionToken: await createSession(account.id) };
  }

  /** Customer sign-in. Admin-role accounts must use the password + passcode flow. */
  async login(input: { email: string; password: string }): Promise<{ user: AuthUser; sessionToken: string }> {
    const account = await accountRepository.findByEmail(normalizeEmail(input.email));
    if (!(await passwordMatches(account, input.password)) || !account) {
      throw AppError.unauthenticated("Invalid email or password");
    }
    if (isAdminRole(account.role)) {
      throw new AppError("Use the admin sign-in", 403, ERROR_CODES.ADMIN_LOGIN_REQUIRED);
    }
    await accountRepository.markLogin(account.id);
    return { user: toAuthUser(account), sessionToken: await createSession(account.id) };
  }

  requestAdminLogin(input: { email: string; password: string }): Promise<{ challengeId: string }> {
    return requestAdminLogin(input);
  }

  verifyAdminOtp(input: { challengeId: string; otp: string }): Promise<{ user: AuthUser; sessionToken: string }> {
    return verifyAdminPasscode(input);
  }

  createSession(accountId: string): Promise<string> {
    return createSession(accountId);
  }

  getUserFromSession(token: string | undefined): Promise<AuthUser | null> {
    return userFromSession(token);
  }

  logout(token: string | undefined): Promise<void> {
    return revokeSession(token);
  }

  requestPasswordReset(email: string): Promise<{ resetPath?: string | undefined }> {
    return requestPasswordReset(email);
  }

  /** Sets the new password and revokes every session of the account. */
  resetPassword(input: { token: string; password: string }): Promise<void> {
    return resetPassword(input);
  }

  async updateProfile(accountId: string, input: { name: string; email: string }): Promise<AuthUser> {
    const email = normalizeEmail(input.email);
    const existing = await accountRepository.findByEmail(email);
    if (existing && existing.id !== accountId) {
      throw AppError.conflict("Email is already registered");
    }
    const updated = await accountRepository.updateProfile(accountId, { name: input.name.trim(), email });
    if (!updated) {
      throw AppError.notFound("Account not found");
    }
    return toAuthUser(updated);
  }

  /**
   * Verifies the current password, stores the new one and revokes every session (other
   * devices included). Returns a fresh session token for the caller.
   */
  async changePassword(accountId: string, input: { currentPassword: string; password: string }): Promise<string> {
    const account = await accountRepository.findById(accountId);
    if (!account) {
      throw AppError.notFound("Account not found");
    }
    if (!(await passwordMatches(account, input.currentPassword))) {
      throw AppError.unauthenticated("Current password is incorrect");
    }
    await replacePasswordAndRevokeSessions(accountId, await hashPassword(input.password));
    return createSession(accountId);
  }

  seedAdmin(): Promise<{ user: AuthUser; created: boolean }> {
    return seedAdmin();
  }
}

export const authService = new AuthService();
