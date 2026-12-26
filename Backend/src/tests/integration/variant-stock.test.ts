import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { type UpdateProductInput, updateProductSchema } from "@/schemas/product";
import { promoInputSchema } from "@/schemas/promo";
import { closePool, pool } from "@/server/database/pool";
import { withTransaction } from "@/server/database/query";
import { checkout } from "@/server/services/orders/checkout.service";
import { orderService } from "@/server/services/orders/order.service";
import { orderCancelService } from "@/server/services/orders/order-cancel.service";
import { cancelUnpaidOrder } from "@/server/services/payments/order-money";
import { productService } from "@/server/services/products/product.service";
import { promoService } from "@/server/services/promo/promo.service";
import { checkoutInput, countRows, enableCardPayments, expectAppError, insertProduct, outcomeOf, productStock, resetData, TEST_ACTOR } from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

type Row = { size: string | null; color: string | null; stock: number; from?: { size: string | null; color: string | null; stock: number } | null };
const RED = { name: "Red", hex: "#ff0000" };
const BLUE = { name: "Blue", hex: "#0000ff" };

async function edit(id: string, input: Omit<UpdateProductInput, "version">) {
  const { version } = await productService.getAdmin(id);
  return productService.update(TEST_ACTOR, id, updateProductSchema.parse({ ...input, version }));
}

/** M and L in red and blue. */
async function trackedProduct(units: { MRed: number; MBlue: number; LRed: number; LBlue: number }): Promise<string> {
  const id = await insertProduct({ stock: 0 });
  const row = (size: string, color: string, stock: number): Row => ({ size, color, stock });
  await edit(id, {
    sizes: ["M", "L"],
    colors: [RED, BLUE],
    variantStock: [row("M", "Red", units.MRed), row("M", "Blue", units.MBlue), row("L", "Red", units.LRed), row("L", "Blue", units.LBlue)],
  });
  return id;
}

function order(lines: Array<{ productId: string; size?: string; color?: string | null; quantity?: number }>) {
  const input = checkoutInput(lines.map(({ productId, quantity = 1 }) => ({ productId, quantity })));
  return { ...input, items: input.items.map((item, i) => ({ ...item, size: lines[i]?.size ?? "M", color: lines[i]?.color ?? null })) };
}

async function stockOf(id: string): Promise<Record<string, number>> {
  const product = await productService.getAdmin(id);
  if (product.variants.length > 0) {
    assert.equal(product.stock, product.variants.reduce((sum, variant) => sum + variant.stock, 0), "total must equal the sum");
  }
  return Object.fromEntries(product.variants.map((variant) => [`${variant.size ?? ""}${variant.color ?? ""}`, variant.stock]));
}

const place = (input: ReturnType<typeof order>) => checkout(input, null, randomUUID());

describe("stock per size and colour", () => {
  beforeEach(resetData);
  after(closePool);

  it("sells the last piece of a combination once, while other combinations stay on sale", async () => {
    const id = await trackedProduct({ MRed: 1, MBlue: 5, LRed: 5, LBlue: 5 });
    const outcomes = await Promise.all(Array.from({ length: 5 }, () => outcomeOf(() => place(order([{ productId: id, color: "Red" }])))));
    assert.equal(outcomes.filter((outcome) => outcome === "created").length, 1);
    assert.equal(outcomes.filter((outcome) => outcome === ERROR_CODES.OUT_OF_STOCK).length, 4);
    assert.deepEqual(await stockOf(id), { MRed: 0, MBlue: 5, LRed: 5, LBlue: 5 });
    const error = await expectAppError(() => place(order([{ productId: id, color: "Red" }])), ERROR_CODES.OUT_OF_STOCK);
    assert.match(error.message, /\(M \/ Red\) is sold out/);
  });

  it("does not deadlock when carts list the same products and combinations in opposite order", async () => {
    const units = { MRed: 20, MBlue: 20, LRed: 20, LBlue: 20 };
    const a = await trackedProduct(units);
    const b = await trackedProduct(units);
    const lines = [{ productId: a, color: "Red" }, { productId: b, color: "Blue" }, { productId: a, size: "L", color: "Blue" }, { productId: b, size: "L", color: "Red" }];
    const outcomes = await Promise.all(Array.from({ length: 10 }, (_, i) => outcomeOf(() => place(order(i % 2 ? lines : [...lines].reverse())))));
    assert.deepEqual([...new Set(outcomes)], ["created"]);
    assert.deepEqual(await stockOf(a), { MRed: 10, MBlue: 20, LRed: 20, LBlue: 10 });
    assert.deepEqual(await stockOf(b), { MRed: 20, MBlue: 10, LRed: 10, LBlue: 20 });
  });

  it("gives a cancelled order's units back to the exact combination", async () => {
    const id = await trackedProduct({ MRed: 3, MBlue: 3, LRed: 3, LBlue: 3 });
    const placed = await place(order([{ productId: id, color: "Red", quantity: 2 }, { productId: id, size: "L", color: "Blue" }]));
    assert.deepEqual(await stockOf(id), { MRed: 1, MBlue: 3, LRed: 3, LBlue: 2 });
    await orderCancelService.cancel(TEST_ACTOR, placed.order.id);
    assert.deepEqual(await stockOf(id), { MRed: 3, MBlue: 3, LRed: 3, LBlue: 3 });
  });

  it("gives units and the promo use back exactly once, however the order ends", async () => {
    await enableCardPayments();
    await promoService.create(TEST_ACTOR, promoInputSchema.parse({ code: "ONCE", discountType: "percentage", amount: 10, minSubtotal: 0 }));
    const unpaid = (id: string) => withTransaction((client) => cancelUnpaidOrder(id, client));
    const cancel = (id: string) => orderCancelService.cancel(TEST_ACTOR, id);
    const remove = (id: string) => orderService.remove(TEST_ACTOR, id);
    const endings = [
      { paymentMethod: "cod", steps: [cancel, cancel, remove] },
      { paymentMethod: "cod", steps: [remove] },
      { paymentMethod: "online", steps: [unpaid, unpaid, cancel, remove] },
    ] as const;
    const id = await trackedProduct({ MRed: 3, MBlue: 3, LRed: 3, LBlue: 3 });
    const { version } = await productService.getAdmin(id);
    for (const { paymentMethod, steps } of endings) {
      const placed = await place({ ...order([{ productId: id, color: "Red", quantity: 2 }]), promoCode: "ONCE", paymentMethod });
      assert.equal((await stockOf(id)).MRed, 1);
      assert.equal(await countRows("SELECT COUNT(*) FROM promo_redemption WHERE released_at IS NULL"), 1);
      const [first, ...later] = steps;
      await Promise.allSettled([first(placed.order.id), first(placed.order.id)]);
      for (const step of later) {
        await step(placed.order.id);
      }
      assert.deepEqual(await stockOf(id), { MRed: 3, MBlue: 3, LRed: 3, LBlue: 3 });
      assert.equal(await countRows("SELECT COUNT(*) FROM promo_redemption WHERE released_at IS NULL"), 0);
    }
    assert.equal((await productService.getAdmin(id)).version, version, "selling and returning never makes an open form stale");
  });

  it("names size, colour and the full address in the order export", async () => {
    const id = await trackedProduct({ MRed: 3, MBlue: 3, LRed: 3, LBlue: 3 });
    await place({ ...order([{ productId: id, color: "Red" }]), address2: "Apt 4" });
    const row = (await orderService.exportAdmin({})).orders[0];
    assert.match(row?.items ?? "", /^1 x .+ \(M, Red, .+\)$/);
    assert.equal(row?.address2, "Apt 4");
    assert.match(row?.state ?? "", /^[A-Z]{2}$/);
  });

  it("refuses a combination the product does not have", async () => {
    const id = await trackedProduct({ MRed: 3, MBlue: 3, LRed: 3, LBlue: 3 });
    await expectAppError(() => place(order([{ productId: id, color: "Green" }])), ERROR_CODES.VALIDATION_FAILED);
    await expectAppError(() => place(order([{ productId: id, size: "XL", color: "Red" }])), ERROR_CODES.VALIDATION_FAILED);
    assert.equal(await productStock(id), 12);
  });

  it("keeps units aside when the combination is gone, and puts them in the total when tracking is off", async () => {
    const id = await trackedProduct({ MRed: 2, MBlue: 0, LRed: 2, LBlue: 0 });
    const first = await place(order([{ productId: id, color: "Red" }]));
    const second = await place(order([{ productId: id, size: "L", color: "Red" }]));
    // M is no longer sold: its last red unit is dropped on purpose.
    await edit(id, {
      sizes: ["L"],
      variantStock: [
        { size: "L", color: "Red", stock: 1, from: { size: "L", color: "Red", stock: 1 } },
        { size: "L", color: "Blue", stock: 0, from: { size: "L", color: "Blue", stock: 0 } },
      ],
      replacesStock: 1,
    });
    await orderCancelService.cancel(TEST_ACTOR, first.order.id);
    assert.deepEqual(await stockOf(id), { LRed: 1, LBlue: 0 });
    assert.equal((await productService.getAdmin(id)).unassignedStock, 1);
    await edit(id, { variantStock: null, dismissUnassigned: 1 });
    await orderCancelService.cancel(TEST_ACTOR, second.order.id);
    const product = await productService.getAdmin(id);
    assert.deepEqual([product.stock, product.variants.length, product.unassignedStock], [2, 0, 0]);
  });

  it("puts units ordered before tracking was switched on into their combination", async () => {
    const id = await insertProduct({ stock: 5 });
    const placed = await place(order([{ productId: id }]));
    await edit(id, { variantStock: [{ size: "M", color: null, stock: 4 }], replacesStock: 4 });
    await orderCancelService.cancel(TEST_ACTOR, placed.order.id);
    assert.deepEqual(await stockOf(id), { M: 5 });
  });

  it("keeps sales made while the editor was open, and refuses numbers typed over outdated stock", async () => {
    const id = await trackedProduct({ MRed: 5, MBlue: 5, LRed: 5, LBlue: 5 });
    const row = (size: string, color: string, stock: number, name = color): Row => ({ size, color: name, stock, from: { size, color, stock: 5 } });
    await place(order([{ productId: id, color: "Red" }]));
    // Blue is renamed and L/Red restocked; M/Red was not touched.
    await edit(id, {
      // The total the form showed is outdated too; only the edited numbers count.
      stock: 24,
      expectedStock: 20,
      colors: [RED, { ...BLUE, name: "Navy" }],
      variantStock: [row("M", "Red", 5), row("M", "Blue", 5, "Navy"), row("L", "Red", 9), row("L", "Blue", 5, "Navy")],
    });
    assert.deepEqual(await stockOf(id), { MRed: 4, MNavy: 5, LRed: 9, LNavy: 5 });
    const typedOverSale = [
      { size: "M", color: "Red", stock: 8, from: { size: "M", color: "Red", stock: 5 } },
      ...["M", "L"].map((size) => ({ size, color: "Navy", stock: 5, from: { size, color: "Navy", stock: 5 } })),
      { size: "L", color: "Red", stock: 9, from: { size: "L", color: "Red", stock: 9 } },
    ];
    await expectAppError(() => edit(id, { variantStock: typedOverSale }), ERROR_CODES.VERSION_CONFLICT);
    // Dropping stock nobody confirmed is refused too.
    await expectAppError(() => edit(id, { sizes: ["M"], variantStock: typedOverSale.slice(1, 2).concat({ size: "M", color: "Red", stock: 4, from: { size: "M", color: "Red", stock: 4 } }) }), ERROR_CODES.VERSION_CONFLICT);
    assert.deepEqual(await stockOf(id), { MRed: 4, MNavy: 5, LRed: 9, LNavy: 5 });
  });

  it("does not let the total or the options change without the combinations", async () => {
    const id = await trackedProduct({ MRed: 1, MBlue: 1, LRed: 1, LBlue: 1 });
    await expectAppError(() => edit(id, { stock: 50 }), ERROR_CODES.VALIDATION_FAILED);
    await expectAppError(() => edit(id, { sizes: ["M", "L", "XL"] }), ERROR_CODES.VALIDATION_FAILED);
    await expectAppError(() => edit(id, { variantStock: [{ size: "M", color: "Red", stock: 1 }], replacesStock: 4 }), ERROR_CODES.VALIDATION_FAILED);
    assert.equal((await edit(id, { title: "Renamed shirt" })).stock, 4);
  });

  it("leaves products with a single stock number as they were", async () => {
    const id = await insertProduct({ stock: 5 });
    const placed = await place(order([{ productId: id, quantity: 2 }]));
    assert.equal((await edit(id, { stock: 7, expectedStock: 3 })).stock, 7);
    await orderCancelService.cancel(TEST_ACTOR, placed.order.id);
    assert.equal(await productStock(id), 9);
    const rows = await pool.query("SELECT 1 FROM product_variant");
    assert.equal(rows.rowCount, 0);
  });
});
