-- Admin second factor hardening (team contract #6, audit #3).
-- * admin_login_attempts: wrong passcodes against the current challenge (invalidated at 5).
-- * admin_failed_logins / admin_locked_until: per-account lockout window across challenges.
-- * admin_login_challenge_id now holds a SHA-256 of the challenge, never the bearer value;
--   any challenge issued before this migration is dropped.
ALTER TABLE account
  ADD COLUMN IF NOT EXISTS admin_login_attempts integer NOT NULL DEFAULT 0
    CHECK (admin_login_attempts >= 0),
  ADD COLUMN IF NOT EXISTS admin_failed_logins integer NOT NULL DEFAULT 0
    CHECK (admin_failed_logins >= 0),
  ADD COLUMN IF NOT EXISTS admin_locked_until timestamptz;

UPDATE account
SET admin_login_challenge_id = NULL,
    admin_login_otp_hash = NULL,
    admin_login_otp_expires = NULL
WHERE admin_login_challenge_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS account_admin_challenge_idx
  ON account (admin_login_challenge_id)
  WHERE admin_login_challenge_id IS NOT NULL;

-- Rate-limit buckets are pruned once refilled (see jobs/prune-security-state.ts).
CREATE INDEX IF NOT EXISTS rate_limit_bucket_last_refill_idx ON rate_limit_bucket (last_refill_at);
