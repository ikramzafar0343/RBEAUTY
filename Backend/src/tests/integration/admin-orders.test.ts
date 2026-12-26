import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { adminOrdersQuerySchema } from "@/schemas/admin-orders";
import { closePool, pool } from "@/server/database/pool";
import { getAdminAlerts } from "@/server/services/alerts/admin-alerts.service";
import { newsletterService } from "@/server/services/newsletter/newsletter.service";
import { orderService } from "@/server/services/orders/order.service";
import { countRows, expectAppError, resetData, TEST_ACTOR } from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

type Seed = { number: string; customer: string; email: string; phone: string; status?: string; payment?: string; at?: string };

async function insertOrder(seed: Seed): Promise<void> {
  await pool.query(
    `INSERT INTO sales_order (order_number, customer, email, phone, shipping_address, shipping_city, shipping_postal_code,
       payment_method, payment_status, status, subtotal, shipping_fee, total, created_at)
     VALUES ($1, $2, $3, $4, '12 Main Street', 'Boston', '02110', $5, $6, $7, 20, 5, 25, $8)`,
    [
      seed.number,
      seed.customer,
      seed.email,
      seed.phone,
      seed.payment ? "online" : "cod",
      seed.payment ?? "not_required",
      seed.status ?? "pending",
      seed.at ?? "2026-03-10T12:00:00Z",
    ],
  );
}

async function find(query: Record<string, string>): Promise<string[]> {
  const parsed = adminOrdersQuerySchema.parse(query);
  const page = await orderService.listAdmin(parsed.page, parsed.limit, parsed, parsed.cursor);
  return page.orders.map((order) => order.orderNumber).sort();
}

describe("admin order search, alerts and newsletter (real PostgreSQL)", () => {
  beforeEach(async () => {
    await resetData();
    await pool.query("TRUNCATE newsletter_subscriber, contact_message");
    await insertOrder({ number: "RB-260310-AAA111", customer: "Maria Lopez", email: "maria@shop.example", phone: "+1 (617) 555-0142" });
    await insertOrder({
      number: "RB-260311-BBB222",
      customer: "100% Fades",
      email: "owner@fades.example",
      phone: "3105550199",
      status: "shipped",
      payment: "paid",
      at: "2026-03-11T02:00:00Z",
    });
    await insertOrder({ number: "RB-260312-CCC333", customer: "Sam Reed", email: "sam@x.example", phone: "2125550100", payment: "awaiting_payment", at: "2026-03-12T12:00:00Z" });
  });
  after(closePool);

  it("finds orders by part of the number, name, email or phone in any format", async () => {
    assert.deepEqual(await find({ search: "bbb2" }), ["RB-260311-BBB222"]);
    assert.deepEqual(await find({ search: "#RB-260310" }), ["RB-260310-AAA111"]);
    assert.deepEqual(await find({ search: "lopez" }), ["RB-260310-AAA111"]);
    assert.deepEqual(await find({ search: "fades.example" }), ["RB-260311-BBB222"]);
    assert.deepEqual(await find({ search: "617-555-0142" }), ["RB-260310-AAA111"]);
    assert.deepEqual(await find({ search: "+1 310 555 0199" }), ["RB-260311-BBB222"]);
    assert.deepEqual(await find({ search: "nobody" }), []);
  });

  it("treats % and _ as text, not wildcards", async () => {
    assert.deepEqual(await find({ search: "100%" }), ["RB-260311-BBB222"]);
    assert.deepEqual(await find({ search: "a_i" }), []);
  });

  it("filters by payment status and by days in the store's time zone", async () => {
    assert.deepEqual(await find({ paymentStatus: "paid" }), ["RB-260311-BBB222"]);
    // 02:00 UTC on the 11th is still the 10th in New York.
    assert.deepEqual(await find({ from: "2026-03-10", to: "2026-03-10", timeZone: "America/New_York" }), ["RB-260310-AAA111", "RB-260311-BBB222"]);
    assert.deepEqual(await find({ from: "2026-03-11", to: "2026-03-11" }), ["RB-260311-BBB222"]);
    assert.deepEqual(await find({ status: "pending", search: "reed" }), ["RB-260312-CCC333"]);
    assert.equal(adminOrdersQuerySchema.safeParse({ timeZone: "x'; DROP" }).success, false);
  });

  it("keeps filters across pages and exports the same orders", async () => {
    const filters = { search: "RB-2603" };
    const first = await orderService.listAdmin(1, 2, filters);
    const second = await orderService.listAdmin(2, 2, filters);
    assert.equal(first.pagination.total, 3);
    assert.equal(first.orders.length + second.orders.length, 3);
    const exported = await orderService.exportAdmin(filters);
    assert.equal(exported.truncated, false);
    assert.deepEqual(exported.orders.map((row) => row.orderNumber), ["RB-260312-CCC333", "RB-260311-BBB222", "RB-260310-AAA111"]);
    assert.equal(exported.orders[2]?.total, "25.00");
    assert.deepEqual([exported.orders[2]?.state, exported.orders[2]?.address2], ["", ""], "orders from before these were asked");
  });

  it("counts work to do and undelivered notifications, without details", async () => {
    await pool.query("INSERT INTO contact_message (name, email, message) VALUES ('A', 'a@x.example', 'Hello there')");
    await pool.query(
      `INSERT INTO support_conversation (visitor_token_hash, status, last_customer_message_at)
       VALUES ('w', 'waiting', now()), ('u', 'assigned', now()), ('b', 'bot', now())`,
    );
    await pool.query(
      `INSERT INTO outbox (topic, aggregate_type, aggregate_id, payload, status, processed_at, last_error) VALUES
         ('notification.email', 'order', $1, '{}', 'dead', now(), 'secret detail'),
         ('notification.email', 'order', $1, '{}', 'skipped', now(), null),
         ('notification.email', 'order', $1, '{}', 'dead', now() - interval '30 days', null)`,
      [randomUUID()],
    );
    const alerts = await getAdminAlerts("SUPER_ADMIN");
    // The unpaid card order is not ready to pack.
    assert.deepEqual([alerts.orders, alerts.messages, alerts.chats], [1, 1, 2]);
    assert.deepEqual(alerts.delivery?.email, { configured: false, failed: 1, skipped: 1, stuck: 0 });
    assert.equal(JSON.stringify(alerts).includes("secret detail"), false);
    assert.equal((await getAdminAlerts("CUSTOMER")).delivery, null);
  });

  it("counts the same orders to pack as the dashboard, without refunded or disputed ones", async () => {
    for (const [index, payment] of ["paid", "partially_refunded", "refunded", "disputed", "canceled", "processing"].entries()) {
      await insertOrder({ number: `RB-260313-PAY00${index}`, customer: "Pay State", email: "p@x.example", phone: "2125550111", payment });
    }
    const { orders } = await getAdminAlerts("SUPER_ADMIN");
    // The cash order from the setup, the paid one and the partly refunded one.
    assert.equal(orders, 3);
    assert.equal((await orderService.summarize(null)).toFulfil, orders);
  });

  it("lists, searches, exports and deletes newsletter subscribers", async () => {
    for (const email of ["ann@one.example", "bob@two.example", "cat@two.example"]) {
      await newsletterService.subscribe(email);
    }
    const page = await newsletterService.listAdmin({ page: 1, limit: 2 });
    assert.equal(page.pagination.total, 3);
    assert.equal(page.subscribers.length, 2);
    const matches = await newsletterService.listAdmin({ page: 1, limit: 20, search: "TWO" });
    assert.equal(matches.pagination.total, 2);
    assert.equal((await newsletterService.exportAdmin("two")).subscribers.length, 2);
    const target = matches.subscribers[0];
    assert.ok(target);
    await newsletterService.remove(TEST_ACTOR, target.id);
    await expectAppError(() => newsletterService.remove(TEST_ACTOR, target.id), ERROR_CODES.NOT_FOUND);
    assert.equal(await countRows("SELECT COUNT(*) FROM newsletter_subscriber"), 2);
    const audit = await pool.query<{ before: { email: string } }>("SELECT before FROM admin_audit_log WHERE action = 'newsletter.deleted'");
    assert.match(audit.rows[0]?.before.email ?? "", /^[bc]\*\*\*@two\.example$/);
  });
});
