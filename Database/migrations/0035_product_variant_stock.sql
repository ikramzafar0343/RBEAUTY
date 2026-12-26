-- Stock per size/colour. A product with rows here keeps one quantity per combination and
-- product.stock is their sum (every stock move locks the product row first, then changes both).
-- A product without rows keeps its single stock number, so existing products are unchanged.
-- size/color are '' when the product has no sizes/no colours.

CREATE TABLE IF NOT EXISTS product_variant (
  product_id uuid NOT NULL REFERENCES product (id) ON DELETE CASCADE,
  size text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT '',
  stock integer NOT NULL CHECK (stock >= 0),
  PRIMARY KEY (product_id, size, color)
);

-- Units returned by a cancelled order whose combination no longer exists. Not part of
-- product.stock; shown in the product editor until the owner has dealt with them.
ALTER TABLE product
  ADD COLUMN IF NOT EXISTS unassigned_stock integer NOT NULL DEFAULT 0 CHECK (unassigned_stock >= 0);
