-- Access paths for admin keyset pagination, FK lookups and guest order lookup.
-- The migration runner wraps every file in one transaction, so CREATE INDEX CONCURRENTLY is not
-- available here; a short lock_timeout makes the deploy fail fast instead of queueing traffic.
SET LOCAL lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS sales_order_active_created_idx
  ON sales_order (created_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS sales_order_item_product_idx
  ON sales_order_item (product_id);

CREATE INDEX IF NOT EXISTS sales_order_lower_email_idx
  ON sales_order (lower(email), created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS account_admin_login_challenge_idx
  ON account (admin_login_challenge_id)
  WHERE admin_login_challenge_id IS NOT NULL;
