-- Expand-only: money events that happen outside the admin panel (Stripe Dashboard refunds,
-- chargebacks, amount mismatches) and one-time customer notifications. The previous release keeps
-- working: every new column is nullable or has a default.
SET LOCAL lock_timeout = '5s';

-- A notification that must go out once (e.g. "order shipped") carries a key; the unique index makes
-- a second insert a no-op. All existing rows are NULL, so the partial index is empty when built.
ALTER TABLE outbox ADD COLUMN IF NOT EXISTS dedupe_key text;
CREATE UNIQUE INDEX IF NOT EXISTS outbox_dedupe_key_idx ON outbox (dedupe_key) WHERE dedupe_key IS NOT NULL;

-- admin = refund form, stripe = made in the Stripe Dashboard, dispute = lost chargeback.
ALTER TABLE payment_refund ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'admin'
  CHECK (source IN ('admin', 'stripe', 'dispute'));
-- The worker looks up refunds Stripe has not answered yet.
CREATE INDEX IF NOT EXISTS payment_refund_pending_idx ON payment_refund (updated_at) WHERE status = 'pending';

-- What Stripe really received when it differs from the order (the order is then not marked paid).
ALTER TABLE payment_attempt ADD COLUMN IF NOT EXISTS mismatch_received_minor bigint
  CHECK (mismatch_received_minor > 0);

-- One row per Stripe dispute. closed_at survives events that arrive in the wrong order.
CREATE TABLE IF NOT EXISTS payment_dispute (
  provider_dispute_id text PRIMARY KEY,
  sales_order_id uuid NOT NULL REFERENCES sales_order (id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  reason text NOT NULL DEFAULT '',
  status text NOT NULL,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_dispute_order_idx ON payment_dispute (sales_order_id);
