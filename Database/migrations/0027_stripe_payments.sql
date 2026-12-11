-- Stripe card payments (F2): payment state on orders, payment attempts, refunds, the Stripe
-- webhook inbox and the admin payment settings. The store charges in USD.

ALTER TABLE sales_order
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'not_required',
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS amount_refunded numeric(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE sales_order
  ADD CONSTRAINT sales_order_payment_status_check CHECK (
    payment_status IN (
      'not_required', 'awaiting_payment', 'processing', 'paid', 'partially_refunded',
      'refunded', 'canceled', 'disputed'
    )
  ),
  ADD CONSTRAINT sales_order_amount_paid_check CHECK (amount_paid >= 0 AND amount_paid <= total),
  ADD CONSTRAINT sales_order_amount_refunded_check CHECK (amount_refunded >= 0 AND amount_refunded <= amount_paid);

CREATE INDEX IF NOT EXISTS sales_order_payment_status_idx
  ON sales_order (payment_status, created_at)
  WHERE deleted_at IS NULL AND payment_status IN ('awaiting_payment', 'processing');

-- One attempt per card order. Its id is the Stripe Idempotency-Key, so retries never create a
-- second PaymentIntent; provider_intent_id is filled once Stripe answered.
CREATE TABLE payment_attempt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id uuid NOT NULL REFERENCES sales_order (id) ON DELETE RESTRICT,
  provider text NOT NULL DEFAULT 'stripe' CHECK (provider = 'stripe'),
  provider_intent_id text UNIQUE,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  status text NOT NULL DEFAULT 'created' CHECK (
    status IN ('created', 'requires_action', 'processing', 'succeeded', 'failed', 'canceled')
  ),
  last_error text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_attempt_one_per_order UNIQUE (sales_order_id)
);

CREATE INDEX payment_attempt_open_idx ON payment_attempt (expires_at)
  WHERE status IN ('created', 'requires_action', 'processing');

-- Refund requests. The row id is the Stripe Idempotency-Key; amounts are reserved here before
-- Stripe is called, so concurrent refunds can never exceed what was paid.
CREATE TABLE payment_refund (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id uuid NOT NULL REFERENCES sales_order (id) ON DELETE RESTRICT,
  payment_attempt_id uuid NOT NULL REFERENCES payment_attempt (id) ON DELETE RESTRICT,
  request_key uuid NOT NULL UNIQUE,
  provider_refund_id text UNIQUE,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  reason text NOT NULL DEFAULT '' CHECK (char_length(reason) <= 300),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed')),
  last_error text,
  created_by uuid REFERENCES account (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX payment_refund_order_idx ON payment_refund (sales_order_id, created_at DESC);

-- Durable inbox: a webhook is acknowledged only after this insert commits; the worker applies it.
CREATE TABLE stripe_webhook_event (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text
);

CREATE INDEX stripe_webhook_event_pending_idx ON stripe_webhook_event (next_attempt_at)
  WHERE processed_at IS NULL;

-- Single-row payment settings. Secrets are AES-256-GCM ciphertext (SECRETS_ENCRYPTION_KEY).
CREATE TABLE payment_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  cod_enabled boolean NOT NULL DEFAULT true,
  stripe_enabled boolean NOT NULL DEFAULT false,
  stripe_publishable_key text NOT NULL DEFAULT '',
  stripe_secret_key_enc text,
  stripe_secret_key_last4 text NOT NULL DEFAULT '',
  stripe_webhook_secret_enc text,
  stripe_webhook_secret_last4 text NOT NULL DEFAULT '',
  stripe_webhook_endpoint_id text,
  stripe_account_id text,
  stripe_account_name text NOT NULL DEFAULT '',
  stripe_verified_at timestamptz,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_settings_one_method CHECK (cod_enabled OR stripe_enabled),
  CONSTRAINT payment_settings_stripe_ready CHECK (
    NOT stripe_enabled OR (
      stripe_publishable_key <> '' AND stripe_secret_key_enc IS NOT NULL
      AND stripe_webhook_secret_enc IS NOT NULL AND stripe_verified_at IS NOT NULL
    )
  )
);

INSERT INTO payment_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Customers pay in USD (decided 11 Dec 2026). Existing orders keep their recorded currency.
UPDATE storefront_setting SET currency = 'USD';
UPDATE storefront_draft SET currency = 'USD';
