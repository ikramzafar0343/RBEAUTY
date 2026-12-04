-- Idempotency keys become client-minted UUIDs scoped by operation (contract #2).
-- Existing rows were payload hashes for checkout, so they are scoped to order.create.
SET LOCAL lock_timeout = '5s';

ALTER TABLE idempotency_key
  ADD COLUMN scope text NOT NULL DEFAULT 'order.create';

ALTER TABLE idempotency_key
  ALTER COLUMN scope DROP DEFAULT;

ALTER TABLE idempotency_key
  DROP CONSTRAINT idempotency_key_pkey;

ALTER TABLE idempotency_key
  ADD CONSTRAINT idempotency_key_pkey PRIMARY KEY (scope, key_value);

ALTER TABLE idempotency_key
  ADD CONSTRAINT idempotency_key_scope_check CHECK (char_length(scope) BETWEEN 1 AND 64),
  ADD CONSTRAINT idempotency_key_value_check CHECK (char_length(key_value) BETWEEN 1 AND 128),
  ADD CONSTRAINT idempotency_key_hash_check CHECK (char_length(request_hash) = 64);
