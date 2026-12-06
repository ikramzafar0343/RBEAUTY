-- Dynamic product taxonomy: admin CRUD replaces hard-coded CHECK enums.

CREATE TABLE IF NOT EXISTS product_category (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_category_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  CONSTRAINT product_category_slug_len CHECK (char_length(slug) BETWEEN 2 AND 60),
  CONSTRAINT product_category_label_len CHECK (char_length(btrim(label)) BETWEEN 1 AND 80)
);

CREATE UNIQUE INDEX IF NOT EXISTS product_category_slug_uidx ON product_category (slug);
CREATE INDEX IF NOT EXISTS product_category_sort_idx ON product_category (sort_order ASC, label ASC);

INSERT INTO product_category (slug, label, sort_order, is_active)
VALUES
  ('new-arrivals', 'New Arrivals', 10, true),
  ('clippers-trimmers', 'Clippers & Trimmers', 20, true),
  ('shears-scissors', 'Shears & Scissors', 30, true),
  ('styling-products', 'Styling Products', 40, true),
  ('tools-accessories', 'Tools & Accessories', 50, true),
  ('barber-kits', 'Barber Kits', 60, true)
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE product DROP CONSTRAINT IF EXISTS product_category_check;
ALTER TABLE product DROP CONSTRAINT IF EXISTS product_categories_check;
