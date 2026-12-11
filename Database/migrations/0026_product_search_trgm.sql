-- Product search uses `title ILIKE '%q%' OR sku ILIKE '%q%'`; trigram GIN indexes let PostgreSQL
-- answer those without a sequential scan once the catalogue grows.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS product_title_trgm_idx
  ON product USING gin (title gin_trgm_ops) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS product_sku_trgm_idx
  ON product USING gin (sku gin_trgm_ops) WHERE deleted_at IS NULL;
