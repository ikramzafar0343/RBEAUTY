-- Until this release the code replaced a stored USD 15 / 150 by the defaults (10, free over 100, no tax),
-- so that is what customers paid. The code now honours stored values: store the price that was really
-- charged, once, so the upgrade changes no live price. A later save of 15 / 150 is kept.
SET LOCAL lock_timeout = '5s';

UPDATE storefront_setting
SET standard_shipping_fee = 10, free_shipping_threshold = 100, free_shipping_enabled = true, tax_enabled = false
WHERE currency = 'USD' AND standard_shipping_fee = 15 AND free_shipping_threshold = 150;

UPDATE storefront_draft
SET standard_shipping_fee = 10, free_shipping_threshold = 100, free_shipping_enabled = true, tax_enabled = false
WHERE currency = 'USD' AND standard_shipping_fee = 15 AND free_shipping_threshold = 150;
