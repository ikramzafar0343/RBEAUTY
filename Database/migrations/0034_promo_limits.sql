-- Promo codes: validity dates and usage limits. NULL means "no limit", so existing codes keep
-- working unchanged. Dates are calendar days in US Eastern time (PROMO_TIME_ZONE); ends_on is included.

ALTER TABLE promo_code
  ADD COLUMN IF NOT EXISTS starts_on date,
  ADD COLUMN IF NOT EXISTS ends_on date,
  ADD COLUMN IF NOT EXISTS max_uses integer CHECK (max_uses > 0),
  ADD COLUMN IF NOT EXISTS max_uses_per_customer integer CHECK (max_uses_per_customer > 0),
  -- Bumped by every edit, so two admins cannot overwrite each other unnoticed.
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE promo_code DROP CONSTRAINT IF EXISTS promo_code_dates_check;
ALTER TABLE promo_code ADD CONSTRAINT promo_code_dates_check CHECK (ends_on >= starts_on);

-- One row per order that used a code. released_at is set when the order is cancelled before it
-- was sent, which gives the use back. RESTRICT: a code that appears on an order cannot be deleted.
CREATE TABLE IF NOT EXISTS promo_redemption (
  sales_order_id uuid PRIMARY KEY REFERENCES sales_order (id) ON DELETE RESTRICT,
  promo_id uuid NOT NULL REFERENCES promo_code (id) ON DELETE RESTRICT,
  customer_email text NOT NULL,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS promo_redemption_promo_idx ON promo_redemption (promo_id, customer_email);

-- Orders placed before this table existed also count as uses.
INSERT INTO promo_redemption (sales_order_id, promo_id, customer_email, released_at, created_at)
SELECT o.id, p.id, lower(btrim(o.email)),
       CASE WHEN o.status = 'cancelled' OR o.deleted_at IS NOT NULL
            THEN COALESCE(o.cancelled_at, o.deleted_at, now()) END,
       o.created_at
FROM sales_order o
INNER JOIN promo_code p ON upper(p.code) = upper(o.promo_code)
ON CONFLICT (sales_order_id) DO NOTHING;
