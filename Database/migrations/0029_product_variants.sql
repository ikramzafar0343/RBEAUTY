-- Colour variants can carry their own photo, shown on the product page when the shopper picks
-- that colour. Sizes are entered by the admin; the old "Custom" placeholder size is removed.

ALTER TABLE product_color
  ADD COLUMN IF NOT EXISTS image_url text
  CHECK (image_url IS NULL OR char_length(image_url) BETWEEN 1 AND 2000);

-- Colours of one product are inserted in a single statement (same created_at), so keep their order.
ALTER TABLE product_color ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

UPDATE product
SET sizes = ARRAY(SELECT size FROM unnest(sizes) AS size WHERE lower(btrim(size)) <> 'custom')
WHERE EXISTS (SELECT 1 FROM unnest(sizes) AS size WHERE lower(btrim(size)) = 'custom');
