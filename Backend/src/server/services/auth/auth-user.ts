import bcrypt from "bcrypt";

import { ADMIN_ROLES, type Role } from "@/constants/roles";
import type { AccountRow } from "@/server/database/repositories/account/account.repository";

export type AuthUser = {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: Role;
  readonly avatarUrl: string | null;
};

export const BCRYPT_COST = 12;

/**
 * Hash of a random value at BCRYPT_COST. Compared against when the e-mail is unknown so a
 * missing account costs the same time as a wrong password (no account enumeration by timing).
 */
const DUMMY_PASSWORD_HASH = "$2b$12$4AnBkA/RWw5KVYnnTq8/0uXhZ74LoUjD47mWklMPFj5OXrTaxWUH6";

export function toAuthUser(row: Pick<AccountRow, "id" | "name" | "email" | "role" | "avatar_url">): AuthUser {
  return { id: row.id, name: row.name, email: row.email, role: row.role, avatarUrl: row.avatar_url };
}

export function isAdminRole(role: Role): boolean {
  return ADMIN_ROLES.includes(role);
}

export function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

/** Constant-work password check: always runs one bcrypt comparison. */
export async function passwordMatches(account: AccountRow | null, password: string): Promise<boolean> {
  const valid = await bcrypt.compare(password, account?.password_hash ?? DUMMY_PASSWORD_HASH);
  return account !== null && valid;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}
