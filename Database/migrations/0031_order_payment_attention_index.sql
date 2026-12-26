-- Orders whose money needs a decision (chargeback open, or cancelled while the payment was kept):
-- read on every admin orders page, so it must not scan the whole table.
SET LOCAL lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS sales_order_payment_attention_idx
  ON sales_order (updated_at DESC)
  WHERE deleted_at IS NULL
    AND (payment_status = 'disputed' OR (status = 'cancelled' AND amount_paid > amount_refunded));

CREATE INDEX IF NOT EXISTS payment_attempt_mismatch_idx
  ON payment_attempt (sales_order_id)
  WHERE mismatch_received_minor IS NOT NULL;
