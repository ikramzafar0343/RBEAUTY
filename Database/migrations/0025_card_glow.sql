-- Card glow overrides (F6). `default` follows the category, then the store-wide setting;
-- `custom` uses glow_color; `off` renders no glow at all.

ALTER TABLE product
  ADD COLUMN IF NOT EXISTS glow_mode text NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS glow_color text;

ALTER TABLE product
  ADD CONSTRAINT product_glow_mode_check CHECK (glow_mode IN ('default', 'custom', 'off')),
  ADD CONSTRAINT product_glow_color_check CHECK (glow_color IS NULL OR glow_color ~ '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT product_glow_custom_color_check CHECK (glow_mode <> 'custom' OR glow_color IS NOT NULL);

ALTER TABLE product_category
  ADD COLUMN IF NOT EXISTS glow_mode text NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS glow_color text;

ALTER TABLE product_category
  ADD CONSTRAINT product_category_glow_mode_check CHECK (glow_mode IN ('default', 'custom', 'off')),
  ADD CONSTRAINT product_category_glow_color_check CHECK (glow_color IS NULL OR glow_color ~ '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT product_category_glow_custom_color_check CHECK (glow_mode <> 'custom' OR glow_color IS NOT NULL);
