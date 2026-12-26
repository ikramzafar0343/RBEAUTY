-- The shop sells in the United States and takes the payment methods enabled in settings, but saved
-- storefront documents still carry copies of older default sentences ("across Pakistan", "cash on
-- delivery" only, 14-day exchange). Only text that equals an old default is replaced; everything
-- the owner wrote, including cleared (empty) fields, stays as it is. Running this again changes nothing.
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION pg_temp.current_default(line text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE((
    SELECT replacement.new_text
    FROM (VALUES
      ('Because the pieces work better together.',
       'Because the gear works harder at the chair.'),
      ('Contemporary menswear with clean silhouettes, considered details and versatile combinations you can make your own — sharp on their own, and even better as a complete look.',
       'Clippers, shears, styling products and kits chosen for real shop work — dependable on their own, and even better set up together at your station.'),
      ('Questions about an order or a product? Email sales@rbeauty.store or WhatsApp us — we are here to help.',
       'Questions about an order or a product? Email sales@rbeautyusa.com or use the form below.'),
      ('Questions about an order or a product? Email sales@rbeautyusa.com or WhatsApp us — we are here to help.',
       'Questions about an order or a product? Email sales@rbeautyusa.com or use the form below.'),
      ('Reach us through the Contact page or WhatsApp for questions about orders or products. Guest orders can also be looked up at Order Lookup with your email and order number.',
       'Reach us through the Contact page for questions about orders or products. Guest orders can also be looked up at Order Lookup with your email and order number.'),
      ('Clear product specs, cash on delivery, and delivery across Pakistan.',
       'Clear product specs, simple checkout, and delivery across the United States.'),
      ('RBEAUTY offers clippers and trimmers, shears and scissors, styling products, tools and accessories, and curated barber kits for professionals and serious groomers in Pakistan.',
       'RBEAUTY offers clippers and trimmers, shears and scissors, styling products, tools and accessories, and curated barber kits for professionals and serious groomers.'),
      ('Do you deliver across Pakistan?',
       'Where do you deliver?'),
      ('Yes. We deliver across Pakistan. Delivery charges and any free-delivery threshold are shown at checkout. Typical delivery is a few working days depending on your city.',
       'We deliver across the United States: all 50 states and Washington, DC. Delivery charges and any free-delivery threshold are shown at checkout.'),
      ('Payment is cash on delivery. Please keep the order total ready when your parcel arrives.',
       'Choose any payment method shown at checkout. The full total, including delivery, is shown before you place your order.'),
      ('Every cut depends on control, consistency and the right setup. RBEAUTY helps barbers across Pakistan find professional tools and products for work at the chair.',
       'Every cut depends on control, consistency and the right setup. RBEAUTY helps barbers across the United States find professional tools and products for work at the chair.'),
      ('We value dependable performance, useful details and products that earn their place in daily service. Our approach is straightforward: make it easier to discover barber supplies you can trust across Pakistan.',
       'We value dependable performance, useful details and products that earn their place in daily service. Our approach is straightforward: make it easier to discover barber supplies you can trust across the United States.'),
      ('Shop Barber Tools & Products in Pakistan | RBEAUTY',
       'Shop Barber Tools & Products | RBEAUTY'),
      ('Shop new barber gear at RBEAUTY. Fresh clippers, shears, styling products and kits in Pakistan.',
       'Shop new barber gear at RBEAUTY. Fresh clippers, shears, styling products and kits.'),
      ('Clippers & Trimmers in Pakistan | RBEAUTY',
       'Clippers & Trimmers | RBEAUTY'),
      ('Shop RBEAUTY clippers and trimmers in Pakistan. Pro power tools for barbers and serious groomers.',
       'Shop RBEAUTY clippers and trimmers. Pro power tools for barbers and serious groomers.'),
      ('Shears & Scissors in Pakistan | RBEAUTY',
       'Shears & Scissors | RBEAUTY'),
      ('Shop shears and scissors from RBEAUTY in Pakistan. Precision cutting tools for barbers.',
       'Shop shears and scissors from RBEAUTY. Precision cutting tools for barbers.'),
      ('Shop styling products at RBEAUTY in Pakistan. Pomades, gels, powders and sprays for the finish.',
       'Shop styling products at RBEAUTY. Pomades, gels, powders and sprays for the finish.'),
      ('Discover barber tools and accessories at RBEAUTY in Pakistan. Capes, combs, brushes and more.',
       'Discover barber tools and accessories at RBEAUTY. Capes, combs, brushes and more.'),
      ('Discover curated barber kits at RBEAUTY in Pakistan. Station-ready sets for pros and apprentices.',
       'Discover curated barber kits at RBEAUTY. Station-ready sets for pros and apprentices.')
    ) AS replacement(old_text, new_text)
    WHERE replacement.old_text = btrim(line)
  ), line)
$$;

-- New text for one stored value, or NULL to keep it exactly as it is.
--  * supportPhone: the old default was saved without a country code; same number, readable form.
--  * display text that is nothing but an earlier shop name becomes the current name. Names inside
--    longer text, SKUs, links, files and ids are the owner's and stay.
--  * whole values, or whole lines of multi-line text, that equal an old default sentence.
CREATE OR REPLACE FUNCTION pg_temp.new_text(field text, value text) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  replaced text;
BEGIN
  IF field = 'supportPhone' THEN
    RETURN CASE WHEN regexp_replace(value, '[ -]', '', 'g') = '03214433514' THEN '+92 321 4433514' END;
  END IF;
  IF field IN ('question', 'answer', 'title', 'titleMark', 'headline', 'first', 'second', 'lead', 'intro', 'description',
               'label', 'alt', 'metaTitle', 'metaDescription', 'productHighlightsMark', 'productHighlightsLead',
               'footerStatementLead', 'footerStatementEnd', 'aboutCopy')
     AND value ~* '^\s*(zermaé|zermae|saddlera|oak\s*&\s*rein|oakrein|musafir)\s*$' THEN
    RETURN 'RBEAUTY';
  END IF;
  SELECT string_agg(pg_temp.current_default(line), E'\n' ORDER BY position) INTO replaced
  FROM unnest(string_to_array(value, E'\n')) WITH ORDINALITY AS part(line, position);
  -- An empty value has no lines, so replaced is NULL and the value is kept.
  RETURN NULLIF(replaced, value);
END
$$;

CREATE OR REPLACE FUNCTION pg_temp.current_copy(field text, node jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  CASE jsonb_typeof(node)
    WHEN 'object' THEN
      RETURN (SELECT COALESCE(jsonb_object_agg(key, pg_temp.current_copy(key, value)), '{}'::jsonb) FROM jsonb_each(node));
    WHEN 'array' THEN
      RETURN (SELECT COALESCE(jsonb_agg(pg_temp.current_copy(field, value) ORDER BY position), '[]'::jsonb)
              FROM jsonb_array_elements(node) WITH ORDINALITY AS item(value, position));
    WHEN 'string' THEN
      RETURN COALESCE(to_jsonb(pg_temp.new_text(field, node #>> '{}')), node);
    ELSE
      RETURN node;
  END CASE;
END
$$;

UPDATE storefront_setting
SET content = pg_temp.current_copy('', content)
WHERE content IS DISTINCT FROM pg_temp.current_copy('', content);

UPDATE storefront_draft
SET content = pg_temp.current_copy('', content)
WHERE content IS DISTINCT FROM pg_temp.current_copy('', content);

UPDATE product
SET return_policy = E'Unused items may be returned or exchanged within 30 days of delivery.\nShipping and return terms follow the published store policies.\nPayment options are shown at checkout.'
WHERE replace(return_policy, E'\r', '') = E'Unused items may be exchanged within 14 days of delivery across Pakistan.\nShipping and return terms follow the published store policies.\nPayment is cash on delivery unless otherwise shown at checkout.';

UPDATE support_faq
SET answer = 'Choose any payment method shown on the checkout page. The full total, including delivery, is shown before you place your order.'
WHERE answer = 'You can pay by card at checkout, or cash on delivery where it is offered. The options available to you are shown on the checkout page.';

UPDATE support_faq
SET answer = 'Delivery time depends on your address and the courier. You get a tracking link as soon as your order ships.'
WHERE answer = 'Orders usually arrive within a few working days depending on your city. You get a tracking link as soon as your order ships.';

UPDATE support_faq
SET answer = 'Yes. Eligible products can be returned within 30 days of the date you receive your order. The conditions are on our Returns page, and you can start a chat with the team to arrange a return.'
WHERE answer = 'Yes — see our Returns page for the window and conditions. Start a chat with the team if you want to arrange a return.';
