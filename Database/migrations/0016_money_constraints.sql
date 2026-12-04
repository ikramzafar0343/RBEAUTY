-- Money invariants. Added NOT VALID (new and updated rows are checked immediately, no full-table
-- scan under an ACCESS EXCLUSIVE lock); 0017 validates existing rows separately.
SET LOCAL lock_timeout = '5s';

ALTER TABLE sales_order
  ADD CONSTRAINT sales_order_discount_amount_check
    CHECK (discount_amount >= 0 AND discount_amount <= subtotal) NOT VALID,
  ADD CONSTRAINT sales_order_total_balance_check
    CHECK (total = subtotal - discount_amount + shipping_fee + tax_amount) NOT VALID,
  ADD CONSTRAINT sales_order_tax_rate_max_check
    CHECK (tax_rate <= 100) NOT VALID;

ALTER TABLE promo_code
  ADD CONSTRAINT promo_code_min_subtotal_check CHECK (min_subtotal >= 0) NOT VALID,
  ADD CONSTRAINT promo_code_percentage_check
    CHECK (discount_type <> 'percentage' OR amount <= 100) NOT VALID;

ALTER TABLE product
  ADD CONSTRAINT product_percentage_discount_check
    CHECK (discount_type <> 'percentage' OR discount <= 100) NOT VALID;

ALTER TABLE storefront_setting
  ADD CONSTRAINT storefront_setting_tax_rate_max_check CHECK (tax_rate <= 100) NOT VALID;
