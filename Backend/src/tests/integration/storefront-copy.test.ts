import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";

import { DEFAULT_RETURN_POLICY } from "@/constants/catalog";
import { pool } from "@/server/database/pool";
import { assertTestDatabase, insertProduct, resetData } from "@/tests/integration/support/fixtures";

const MIGRATION = path.resolve(process.cwd(), "../Database/migrations/0036_storefront_copy_us_market.sql");
const OLD_RETURN_POLICY =
  "Unused items may be exchanged within 14 days of delivery across Pakistan.\nShipping and return terms follow the published store policies.\nPayment is cash on delivery unless otherwise shown at checkout.";

const STORED = {
  heroHeadline: "Owner headline about Pakistan",
  faqItems: [
    { id: "delivery", question: "Do you deliver across Pakistan?", answer: "My own answer.\nTwo lines." },
    { id: "payment", question: "How do I pay?", answer: "Payment is cash on delivery. Please keep the order total ready when your parcel arrives." },
  ],
  features: [{ title: "Musafir quality", description: "Garments and footwear", icon: "shield" }],
  footerStatementEnd: " MUSAFIR ",
  supportPhone: "03214433514",
  // Everything below must come out exactly as it went in.
  heroVideoSrc: "",
  socialPinterest: "",
  socialFacebook: "https://facebook.com/musafir",
  socialInstagram: "instagram.com/Musafir",
  bestSellerColors: ["", "#d0d5d2", ""],
  aboutTitle: "Formerly Saddlera of Texas",
  contactTitle: "   ",
  collectionImages: { all: "uploads/Musafir hero.png", new: "", kits: "Musafir" },
  shopCategories: [{ id: "MUSAFIR", sku: "MUSAFIR-001", title: "", href: "Musafir", image: "", alt: "Zerma\u00e9 \u2702 \ud83d\udc88", color: null }],
  nested: { empty: {}, list: [], deep: [{ text: "", lines: "\n\nTwo\r\n\n", ok: false, on: true, ratio: 0.1, big: 12345678901234, whole: 1.0 }] },
  aboutCopy:
    "Owner intro.\nEvery cut depends on control, consistency and the right setup. RBEAUTY helps barbers across Pakistan find professional tools and products for work at the chair.\n",
  heroProductSrc: "/assets/images/musafir-hero.png",
  bestSellerSkus: ["MUSAFIR-001", "Musafir", ""],
  cardGlow: { enabled: true, size: 3, color: null },
};

async function runMigration(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(await readFile(MIGRATION, "utf8"));
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function storedContent(): Promise<typeof STORED> {
  const result = await pool.query<{ content: typeof STORED }>("SELECT content FROM storefront_setting WHERE setting_key = 'default'");
  const row = result.rows[0];
  assert.ok(row);
  return row.content;
}

describe("migration 0036: old default copy", () => {
  let original: unknown;

  before(async () => {
    assertTestDatabase();
    await resetData();
    original = await storedContent();
    await pool.query("UPDATE storefront_setting SET content = $1 WHERE setting_key = 'default'", [JSON.stringify(STORED)]);
  });

  after(async () => {
    await pool.query("UPDATE storefront_setting SET content = $1 WHERE setting_key = 'default'", [JSON.stringify(original)]);
    await resetData();
    await pool.end();
  });

  it("replaces only exact old defaults and is safe to run twice", async () => {
    const oldPolicy = await insertProduct({ stock: 1 });
    const ownPolicy = await insertProduct({ stock: 1 });
    await pool.query("UPDATE product SET return_policy = $2 WHERE id = $1", [oldPolicy, OLD_RETURN_POLICY]);
    await pool.query("UPDATE product SET return_policy = 'Final sale in 14 days' WHERE id = $1", [ownPolicy]);

    await runMigration();
    const first = await storedContent();
    assert.deepEqual(first, {
      ...STORED,
      faqItems: [
        { ...STORED.faqItems[0], question: "Where do you deliver?" },
        {
          ...STORED.faqItems[1],
          answer: "Choose any payment method shown at checkout. The full total, including delivery, is shown before you place your order.",
        },
      ],
      footerStatementEnd: "RBEAUTY",
      supportPhone: "+92 321 4433514",
      aboutCopy:
        "Owner intro.\nEvery cut depends on control, consistency and the right setup. RBEAUTY helps barbers across the United States find professional tools and products for work at the chair.\n",
    });

    const policies = await pool.query<{ id: string; return_policy: string }>("SELECT id, return_policy FROM product");
    const byId = new Map(policies.rows.map((row) => [row.id, row.return_policy]));
    assert.equal(byId.get(oldPolicy), DEFAULT_RETURN_POLICY);
    assert.equal(byId.get(ownPolicy), "Final sale in 14 days");

    await runMigration();
    assert.deepEqual(await storedContent(), first);
  });

  it("leaves no old promises in the chat answers", async () => {
    const answers = await pool.query<{ answer: string }>("SELECT answer FROM support_faq");
    const text = answers.rows.map((row) => row.answer).join("\n");
    assert.match(text, /within 30 days/);
    assert.doesNotMatch(text, /working days|cash on delivery where/);
  });
});
