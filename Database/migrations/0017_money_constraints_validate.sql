-- Validate the 0016 constraints (SHARE UPDATE EXCLUSIVE lock: reads and writes continue).
-- A constraint whose existing rows violate it stays NOT VALID (still enforced for every new
-- write) and the migration reports the offending row count instead of rewriting financial history.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  item record;
  violations bigint;
BEGIN
  FOR item IN
    SELECT * FROM (VALUES
      ('sales_order', 'sales_order_discount_amount_check',
        'NOT (discount_amount >= 0 AND discount_amount <= subtotal)'),
      ('sales_order', 'sales_order_total_balance_check',
        'total <> subtotal - discount_amount + shipping_fee + tax_amount'),
      ('sales_order', 'sales_order_tax_rate_max_check', 'tax_rate > 100'),
      ('promo_code', 'promo_code_min_subtotal_check', 'min_subtotal < 0'),
      ('promo_code', 'promo_code_percentage_check', 'discount_type = ''percentage'' AND amount > 100'),
      ('product', 'product_percentage_discount_check', 'discount_type = ''percentage'' AND discount > 100'),
      ('storefront_setting', 'storefront_setting_tax_rate_max_check', 'tax_rate > 100')
    ) AS checks (table_name, constraint_name, violation)
  LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE %s', item.table_name, item.violation) INTO violations;
    IF violations = 0 THEN
      EXECUTE format('ALTER TABLE %I VALIDATE CONSTRAINT %I', item.table_name, item.constraint_name);
    ELSE
      RAISE WARNING 'Constraint %.% left NOT VALID: % existing row(s) violate it',
        item.table_name, item.constraint_name, violations;
    END IF;
  END LOOP;
END;
$$;
