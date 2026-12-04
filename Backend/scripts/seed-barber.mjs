/**
 * Seed 5 barber shop demo products across shop categories as best sellers.
 * Updates storefront bestSellerSkus to match.
 *
 * Run: npm run db:seed:catalog
 * On VPS: docker compose exec backend node scripts/seed-barber.mjs
 */
import { randomUUID } from "crypto";
import pg from "pg";

import { databaseUrl } from "./db-url.mjs";

const pool = new pg.Pool({
  connectionString: databaseUrl(),
});

const RETURN_POLICY =
  "Unused items may be exchanged within 14 days of delivery across Pakistan.\nShipping and return terms follow the published store policies.\nPayment is cash on delivery unless otherwise shown at checkout.";

const PRODUCTS = [
  {
    sku: "RBE-CLIP-001",
    title: "Pro Fade Clipper",
    slug: "pro-fade-clipper",
    category: "clippers-trimmers",
    categories: ["clippers-trimmers", "new-arrivals"],
    price: 18500,
    originalPrice: 22000,
    description:
      "Cordless fade clipper with strong motor and precise blade control — built for all-day chair work.",
    image: "/assets/images/rbeauty-clippers-trimmers.blk1.png",
    alt: "RBEAUTY pro fade clipper",
    includes: "Clipper, charging cable, blade guards",
    composition: "Metal blade, reinforced housing",
    care: "Oil blades after each use; keep vents clear of hair",
    sizes: ["S", "M", "L", "XL"],
  },
  {
    sku: "RBE-SHEAR-002",
    title: "Precision Cutting Shear",
    slug: "precision-cutting-shear",
    category: "shears-scissors",
    categories: ["shears-scissors", "new-arrivals"],
    price: 12900,
    originalPrice: 14900,
    description:
      "Balanced cutting shear for clean lines and everyday precision behind the chair.",
    image: "/assets/images/rbeauty-shears-scissors.blk1.png",
    alt: "RBEAUTY precision cutting shear",
    includes: "Shear, finger rest, storage sleeve",
    composition: "Stainless steel",
    care: "Wipe clean after use; oil pivot regularly",
    sizes: ["M", "L", "XL"],
  },
  {
    sku: "RBE-STYLE-003",
    title: "Matte Hold Pomade",
    slug: "matte-hold-pomade",
    category: "styling-products",
    categories: ["styling-products"],
    price: 3200,
    originalPrice: null,
    description:
      "Matte-finish pomade with workable hold — finishes fades and textured cuts without shine overload.",
    image: "/assets/images/rbeauty-styling-products.blk1.png",
    alt: "RBEAUTY matte hold pomade",
    includes: "100g jar",
    composition: "Water-based styling formula",
    care: "Store sealed at room temperature",
    sizes: ["S", "M", "L"],
  },
  {
    sku: "RBE-TOOL-004",
    title: "Station Cape & Comb Set",
    slug: "station-cape-comb-set",
    category: "tools-accessories",
    categories: ["tools-accessories"],
    price: 4500,
    originalPrice: 5200,
    description:
      "Cut cape with clip closure plus dual combs — station essentials for clean, tidy cuts.",
    image: "/assets/images/rbeauty-tools-accessories.blk1.png",
    alt: "RBEAUTY station cape and comb set",
    includes: "Cape, wide comb, fine comb",
    composition: "Nylon cape, plastic combs",
    care: "Wipe cape after use; wash as needed",
    sizes: ["M", "L", "XL"],
  },
  {
    sku: "RBE-KIT-005",
    title: "Starter Barber Kit",
    slug: "starter-barber-kit",
    category: "barber-kits",
    categories: ["barber-kits", "new-arrivals", "clippers-trimmers"],
    price: 34900,
    originalPrice: 39900,
    description:
      "Curated starter kit with clipper, shear, styling finish and station accessories — gear up in one go.",
    image: "/assets/images/rbeauty-barber-kits.blk1.png",
    alt: "RBEAUTY starter barber kit",
    includes: "Clipper, shear, pomade, cape, combs",
    composition: "Mixed station kit",
    care: "Follow care notes for each included tool",
    sizes: ["S", "M", "L", "XL"],
  },
];

const client = await pool.connect();
try {
  await client.query("begin");

  const legacy = await client.query(
    `update product
     set status = 'archived', deleted_at = coalesce(deleted_at, now()), best_seller = false
     where sku in (
         'ZM-SAD-001', 'ZM-BRI-001', 'ZM-SHO-001',
         'MSF-COAT-001', 'MSF-COAT-002', 'MSF-COAT-003', 'MSF-COAT-004', 'MSF-COAT-005'
       )
        or (
          deleted_at is null
          and slug = any($1::text[])
          and sku <> all($2::text[])
        )
     returning sku, slug`,
    [PRODUCTS.map((item) => item.slug), PRODUCTS.map((item) => item.sku)],
  );
  for (const row of legacy.rows) {
    console.log("archived colliding/legacy", row.sku, row.slug);
  }

  for (const item of PRODUCTS) {
    const existing = await client.query(
      `select id from product where sku = $1 or slug = $2 order by case when sku = $1 then 0 else 1 end limit 1`,
      [item.sku, item.slug],
    );
    let productId = existing.rows[0]?.id;
    if (!productId) {
      productId = randomUUID();
      await client.query(
        `insert into product (
           id, title, slug, sku, category, categories, price, original_price, discount, discount_type,
           description_intro, description_detail, description_highlights,
           spec_composition, spec_care, spec_includes, return_policy, sizes, tile_color,
           best_seller, stock, status
         ) values (
           $1,$2,$3,$4,$5,$6,$7,$8,0,'percentage',$9,$9,'{}',$10,$11,$12,$13,$14,null,true,80,'published'
         )`,
        [
          productId,
          item.title,
          item.slug,
          item.sku,
          item.category,
          item.categories,
          item.price,
          item.originalPrice,
          item.description,
          item.composition,
          item.care,
          item.includes,
          RETURN_POLICY,
          item.sizes,
        ],
      );
      console.log("created", item.sku, item.title, "→", item.category);
    } else {
      await client.query(
        `update product set
           title = $2, slug = $3, sku = $4, category = $5, categories = $6, price = $7, original_price = $8,
           description_intro = $9, description_detail = $9,
           spec_composition = $10, spec_care = $11, spec_includes = $12,
           sizes = $13, best_seller = true, stock = 80, status = 'published', deleted_at = null
         where id = $1`,
        [
          productId,
          item.title,
          item.slug,
          item.sku,
          item.category,
          item.categories,
          item.price,
          item.originalPrice,
          item.description,
          item.composition,
          item.care,
          item.includes,
          item.sizes,
        ],
      );
      console.log("updated", item.sku, item.title, "→", item.category);
    }

    await client.query("delete from product_image where product_id = $1", [productId]);
    await client.query(
      `insert into product_image (id, product_id, url, alt, sort_order)
       values ($1, $2, $3, $4, 0)`,
      [randomUUID(), productId, item.image, item.alt],
    );
  }

  const sf = await client.query("select content from storefront_setting where setting_key = 'default'");
  const content = sf.rows[0]?.content ?? {};
  content.bestSellerSkus = PRODUCTS.map((item) => item.sku);
  await client.query("update storefront_setting set content = $1::jsonb where setting_key = 'default'", [
    JSON.stringify(content),
  ]);
  console.log("storefront bestSellerSkus =>", content.bestSellerSkus);

  await client.query("commit");
  console.log("done — 5 barber best sellers seeded");
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  client.release();
  await pool.end();
}
