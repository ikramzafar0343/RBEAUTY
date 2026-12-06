-- Merchandising fields so Admin Collections also drive homepage Shop-by-Category tiles.

ALTER TABLE product_category
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS image_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS card_color text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS show_on_homepage boolean NOT NULL DEFAULT true;

-- Seed tile copy/images from the previous CMS defaults (slug match).
UPDATE product_category SET
  description = 'Corded and cordless power for fades, bulk and detail work.',
  image_url = '/assets/images/rbeauty-clippers-trimmers.blk1.png',
  card_color = '#E8E8E8',
  show_on_homepage = true
WHERE slug = 'clippers-trimmers';

UPDATE product_category SET
  description = 'Cutting and thinning shears with control you can trust.',
  image_url = '/assets/images/rbeauty-shears-scissors.blk1.png',
  card_color = '#D4D4D4',
  show_on_homepage = true
WHERE slug = 'shears-scissors';

UPDATE product_category SET
  description = 'Pomades, gels, powders and sprays that finish the cut.',
  image_url = '/assets/images/rbeauty-styling-products.blk1.png',
  card_color = '#F5F5F5',
  show_on_homepage = true
WHERE slug = 'styling-products';

UPDATE product_category SET
  description = 'Combs, brushes, capes and station essentials.',
  image_url = '/assets/images/rbeauty-tools-accessories.blk1.png',
  card_color = '#E8E8E8',
  show_on_homepage = true
WHERE slug = 'tools-accessories';

UPDATE product_category SET
  description = 'Curated station kits so you gear up in one go.',
  image_url = '/assets/images/rbeauty-barber-kits.blk1.png',
  card_color = '#D4D4D4',
  show_on_homepage = true
WHERE slug = 'barber-kits';

-- New Arrivals stays a product filter, not a homepage shop card by default.
UPDATE product_category SET
  description = 'Fresh drops and newest gear.',
  image_url = '',
  card_color = '#F5F5F5',
  show_on_homepage = false
WHERE slug = 'new-arrivals';
