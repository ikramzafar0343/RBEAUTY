-- Admin order search matches part of the order number, customer name, email or phone digits
-- (`ILIKE '%q%'`); trigram GIN indexes answer those without scanning every order.
-- pg_trgm is installed by 0026_product_search_trgm.sql.
SET LOCAL lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS sales_order_number_trgm_idx
  ON sales_order USING gin (order_number gin_trgm_ops) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS sales_order_customer_trgm_idx
  ON sales_order USING gin (customer gin_trgm_ops) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS sales_order_email_trgm_idx
  ON sales_order USING gin (email gin_trgm_ops) WHERE deleted_at IS NULL;

-- Same expression as phoneDigits in order.search.ts; both must stay identical.
CREATE INDEX IF NOT EXISTS sales_order_phone_digits_trgm_idx
  ON sales_order USING gin (regexp_replace(phone, '\D', '', 'g') gin_trgm_ops) WHERE deleted_at IS NULL;
