-- Newest-first newsletter list, and the "notifications not delivered" check that every open admin
-- tab polls (failed or skipped outbox rows of the last days).
SET LOCAL lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS newsletter_subscriber_created_idx
  ON newsletter_subscriber (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS outbox_undelivered_idx
  ON outbox (processed_at) WHERE status IN ('skipped', 'dead');
