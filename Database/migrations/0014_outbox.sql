-- Transactional outbox: rows are written in the same transaction as the business change and
-- delivered at-least-once by `npm run worker` (FOR UPDATE SKIP LOCKED claims + leases).
SET LOCAL lock_timeout = '5s';

CREATE TABLE outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL CHECK (topic IN ('notification.email', 'notification.whatsapp')),
  aggregate_type text NOT NULL CHECK (char_length(aggregate_type) BETWEEN 1 AND 64),
  aggregate_id uuid NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'skipped', 'dead')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 8 CHECK (max_attempts BETWEEN 1 AND 50),
  available_at timestamptz NOT NULL DEFAULT NOW(),
  lease_token uuid,
  locked_until timestamptz,
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 2000),
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT outbox_lease_check CHECK (status <> 'processing' OR (lease_token IS NOT NULL AND locked_until IS NOT NULL))
);

CREATE INDEX outbox_pending_due_idx ON outbox (available_at) WHERE status = 'pending';
CREATE INDEX outbox_processing_lease_idx ON outbox (locked_until) WHERE status = 'processing';
CREATE INDEX outbox_finished_idx ON outbox (processed_at) WHERE status IN ('sent', 'skipped');
CREATE INDEX outbox_aggregate_idx ON outbox (aggregate_type, aggregate_id);

CREATE TRIGGER outbox_set_updated_at
BEFORE UPDATE ON outbox
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
