-- Storefront draft/publish (contract #5). The live row keeps serving GET /storefront; admins edit
-- storefront_draft and publish it. Both rows carry an optimistic-lock version.
SET LOCAL lock_timeout = '5s';

ALTER TABLE storefront_setting
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  ADD COLUMN published_at timestamptz NOT NULL DEFAULT NOW();

ALTER TABLE storefront_setting
  ADD CONSTRAINT storefront_setting_key_unique UNIQUE USING INDEX storefront_setting_key_idx;

CREATE TABLE storefront_draft (
  setting_key text PRIMARY KEY REFERENCES storefront_setting (setting_key) ON DELETE CASCADE,
  currency text NOT NULL,
  standard_shipping_fee numeric(12, 2) NOT NULL CHECK (standard_shipping_fee >= 0),
  free_shipping_threshold numeric(12, 2) NOT NULL CHECK (free_shipping_threshold >= 0),
  free_shipping_enabled boolean NOT NULL,
  tax_enabled boolean NOT NULL,
  tax_rate numeric(6, 2) NOT NULL CHECK (tax_rate >= 0 AND tax_rate <= 100),
  tax_label text NOT NULL,
  theme jsonb NOT NULL DEFAULT '{}'::jsonb,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE TRIGGER storefront_draft_set_updated_at
BEFORE UPDATE ON storefront_draft
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO storefront_draft (
  setting_key, currency, standard_shipping_fee, free_shipping_threshold, free_shipping_enabled,
  tax_enabled, tax_rate, tax_label, theme, content
)
SELECT setting_key, currency, standard_shipping_fee, free_shipping_threshold, free_shipping_enabled,
       tax_enabled, tax_rate, tax_label, theme, content
FROM storefront_setting;
