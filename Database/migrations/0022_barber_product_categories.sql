-- RBEAUTY barber shop taxonomy: replace menswear product categories.

UPDATE product
SET category = 'new-arrivals',
    categories = ARRAY['new-arrivals']::text[],
    status = CASE WHEN status = 'published' THEN 'draft' ELSE status END,
    updated_at = NOW()
WHERE category IS NOT NULL
  AND category NOT IN (
    'new-arrivals',
    'clippers-trimmers',
    'shears-scissors',
    'styling-products',
    'tools-accessories',
    'barber-kits'
  );

UPDATE product
SET categories = ARRAY(
  SELECT unnest(categories)
  INTERSECT
  SELECT unnest(ARRAY[
    'new-arrivals',
    'clippers-trimmers',
    'shears-scissors',
    'styling-products',
    'tools-accessories',
    'barber-kits'
  ]::text[])
),
updated_at = NOW()
WHERE categories IS NOT NULL;

UPDATE product
SET categories = ARRAY['new-arrivals']::text[],
    updated_at = NOW()
WHERE categories IS NULL OR cardinality(categories) = 0;

ALTER TABLE product DROP CONSTRAINT IF EXISTS product_category_check;
ALTER TABLE product
  ADD CONSTRAINT product_category_check
  CHECK (
    category IN (
      'new-arrivals',
      'clippers-trimmers',
      'shears-scissors',
      'styling-products',
      'tools-accessories',
      'barber-kits'
    )
  );

ALTER TABLE product DROP CONSTRAINT IF EXISTS product_categories_check;
ALTER TABLE product
  ADD CONSTRAINT product_categories_check
  CHECK (
    categories <@ ARRAY[
      'new-arrivals',
      'clippers-trimmers',
      'shears-scissors',
      'styling-products',
      'tools-accessories',
      'barber-kits'
    ]::text[]
  );
