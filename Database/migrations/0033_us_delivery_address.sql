-- US delivery addresses: state and apartment line. Nullable on purpose: orders and saved
-- addresses from before this release have neither and must keep loading, paying and cancelling.

ALTER TABLE sales_order
  ADD COLUMN IF NOT EXISTS shipping_address2 text,
  ADD COLUMN IF NOT EXISTS shipping_state text CHECK (shipping_state ~ '^[A-Z]{2}$');

ALTER TABLE user_address
  ADD COLUMN IF NOT EXISTS address2 text,
  ADD COLUMN IF NOT EXISTS state text CHECK (state ~ '^[A-Z]{2}$');
