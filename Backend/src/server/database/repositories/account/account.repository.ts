import type { PoolClient } from "pg";

import type { Role } from "@/constants/roles";
import { query } from "@/server/database/query";

export type AccountRow = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  avatar_url: string | null;
  deleted_at: Date | null;
  admin_login_challenge_id: string | null;
  admin_login_otp_hash: string | null;
  admin_login_otp_expires: Date | null;
  admin_login_attempts: number;
  admin_locked_until: Date | null;
};

const ACCOUNT_COLUMNS = `id, name, email, password_hash, role, avatar_url, deleted_at,
  admin_login_challenge_id, admin_login_otp_hash, admin_login_otp_expires, last_login_at,
  admin_login_attempts, admin_locked_until`;

export class AccountRepository {
  async findByEmail(email: string, client?: PoolClient): Promise<AccountRow | null> {
    const result = await query<AccountRow>(
      `SELECT ${ACCOUNT_COLUMNS} FROM account WHERE email = $1 AND deleted_at IS NULL LIMIT 1`,
      [email],
      client,
    );
    return result.rows[0] ?? null;
  }

  async findById(id: string, client?: PoolClient): Promise<AccountRow | null> {
    const result = await query<AccountRow>(
      `SELECT ${ACCOUNT_COLUMNS} FROM account WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [id],
      client,
    );
    return result.rows[0] ?? null;
  }

  async findByAdminChallenge(challengeId: string): Promise<AccountRow | null> {
    const result = await query<AccountRow>(
      `SELECT ${ACCOUNT_COLUMNS} FROM account
       WHERE admin_login_challenge_id = $1 AND deleted_at IS NULL LIMIT 1`,
      [challengeId],
    );
    return result.rows[0] ?? null;
  }

  async insert(input: {
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
  }): Promise<AccountRow> {
    const result = await query<AccountRow>(
      `INSERT INTO account (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING ${ACCOUNT_COLUMNS}`,
      [input.name, input.email, input.passwordHash, input.role],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Account insert returned no row");
    }
    return row;
  }

  async markLogin(id: string): Promise<void> {
    await query(`UPDATE account SET last_login_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, [id]);
  }

  /** Stores the hash of a fresh passcode challenge; resets its attempt counter. */
  async setAdminChallenge(id: string, input: {
    challengeHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await query(
      `UPDATE account
       SET admin_login_challenge_id = $2,
           admin_login_otp_hash = NULL,
           admin_login_otp_expires = $3,
           admin_login_attempts = 0
       WHERE id = $1 AND deleted_at IS NULL`,
      [id, input.challengeHash, input.expiresAt],
    );
  }

  /**
   * Counts a wrong passcode against the challenge; at `maxAttempts` the challenge is
   * invalidated in the same statement. Returns the new count, or null if the challenge is gone.
   */
  async recordPasscodeFailure(id: string, challengeHash: string, maxAttempts: number): Promise<number | null> {
    const result = await query<{ admin_login_attempts: number }>(
      `UPDATE account
       SET admin_login_attempts = admin_login_attempts + 1,
           admin_login_challenge_id = CASE WHEN admin_login_attempts + 1 >= $3 THEN NULL ELSE admin_login_challenge_id END,
           admin_login_otp_expires = CASE WHEN admin_login_attempts + 1 >= $3 THEN NULL ELSE admin_login_otp_expires END
       WHERE id = $1 AND admin_login_challenge_id = $2 AND deleted_at IS NULL
       RETURNING admin_login_attempts`,
      [id, challengeHash, maxAttempts],
    );
    return result.rows[0]?.admin_login_attempts ?? null;
  }

  /**
   * Counts a failed admin password/passcode attempt; reaching `threshold` locks the account
   * for `lockSeconds` and starts a new count.
   */
  async recordAdminFailure(id: string, threshold: number, lockSeconds: number): Promise<void> {
    await query(
      `UPDATE account
       SET admin_failed_logins = CASE WHEN admin_failed_logins + 1 >= $2 THEN 0 ELSE admin_failed_logins + 1 END,
           admin_locked_until = CASE
             WHEN admin_failed_logins + 1 >= $2 THEN NOW() + make_interval(secs => $3)
             ELSE admin_locked_until END
       WHERE id = $1 AND deleted_at IS NULL`,
      [id, threshold, lockSeconds],
    );
  }

  /** Single use: succeeds only while the challenge is still live and under the attempt cap. */
  async consumeAdminChallenge(id: string, challengeHash: string, maxAttempts: number): Promise<boolean> {
    const result = await query(
      `UPDATE account
       SET admin_login_challenge_id = NULL,
           admin_login_otp_hash = NULL,
           admin_login_otp_expires = NULL,
           admin_login_attempts = 0,
           admin_failed_logins = 0,
           admin_locked_until = NULL,
           last_login_at = NOW()
       WHERE id = $1 AND admin_login_challenge_id = $2 AND admin_login_attempts < $3
         AND admin_login_otp_expires > NOW() AND deleted_at IS NULL`,
      [id, challengeHash, maxAttempts],
    );
    return result.rowCount === 1;
  }

  async updatePassword(id: string, passwordHash: string, client?: PoolClient): Promise<void> {
    await query(`UPDATE account SET password_hash = $2 WHERE id = $1 AND deleted_at IS NULL`, [id, passwordHash], client);
  }

  async updateProfile(id: string, input: { name: string; email: string }, client?: PoolClient): Promise<AccountRow | null> {
    const result = await query<AccountRow>(
      `UPDATE account SET name = $2, email = $3 WHERE id = $1 AND deleted_at IS NULL RETURNING ${ACCOUNT_COLUMNS}`,
      [id, input.name, input.email],
      client,
    );
    return result.rows[0] ?? null;
  }
}

export const accountRepository = new AccountRepository();
