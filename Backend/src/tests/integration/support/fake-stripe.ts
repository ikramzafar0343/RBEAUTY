import { randomUUID } from "node:crypto";
import { mock } from "node:test";

import { sealSecret } from "@/lib/secret-box";
import { pool } from "@/server/database/pool";
import type { StripeDispute, StripePaymentIntent, StripeRefund } from "@/server/payments/stripe-client";
import { checkout } from "@/server/services/orders/checkout.service";
import { applyPaymentIntent } from "@/server/services/payments/apply-payment-intent";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";
import { checkoutInput, enableCardPayments, insertProduct, TEST_ACTOR } from "@/tests/integration/support/fixtures";

export const CARD_EMAIL = "card@example.com";

type Json = Record<string, unknown>;

/** How the fake answers the next refund request. `lost` = Stripe makes the refund, its answer is lost. */
export type RefundBehaviour = "succeeded" | "pending" | "refused" | "unreachable" | "lost";

/**
 * Stands in for Stripe's HTTP API: PaymentIntents, refunds with idempotency keys, webhook endpoints.
 * Tests change `behaviour` and read `calls` and `refunds`.
 */
export class FakeStripe {
  readonly calls: string[] = [];
  readonly intents = new Map<string, StripePaymentIntent>();
  readonly refunds = new Map<string, StripeRefund>();
  readonly endpoints = new Map<string, { id: string; url: string; secret: string }>();
  refund: RefundBehaviour = "succeeded";
  payBeforeCancel = false;
  offline = false;
  /** Stripe cancels the PaymentIntent, but its answer never arrives. */
  loseCancelAnswer = false;
  /** missing = the key belongs to another account (404 resource_missing), revoked = key no longer valid (401). */
  key: "valid" | "missing" | "revoked" = "valid";

  install(): this {
    mock.method(globalThis, "fetch", async (url: string | URL, init: RequestInit = {}) => this.answer(new URL(url), init));
    return this;
  }

  pay(intentId: string, amount?: number): StripePaymentIntent {
    const intent = this.intents.get(intentId);
    if (!intent) {
      throw new Error(`Unknown intent ${intentId}`);
    }
    const paid = { ...intent, status: "succeeded", amount_received: amount ?? intent.amount } as StripePaymentIntent;
    this.intents.set(intentId, paid);
    return paid;
  }

  private answer(url: URL, init: RequestInit): Response {
    const path = url.pathname.replace("/v1", "");
    const method = init.method ?? "GET";
    this.calls.push(`${method} ${path.replace(/(pi|re|we)_\w+/, "$1")}`);
    if (this.offline) {
      throw new Error("socket hang up");
    }
    if (this.key === "revoked") {
      return Response.json({ error: { type: "invalid_request_error", message: "Expired API Key provided" } }, { status: 401 });
    }
    if (this.key === "missing" && (/^\/(payment_intents|refunds)\/./.test(path) || url.searchParams.has("payment_intent"))) {
      return Response.json({ error: { type: "invalid_request_error", code: "resource_missing", message: "No such payment_intent" } }, { status: 404 });
    }
    const form = new URLSearchParams(typeof init.body === "string" ? init.body : "");
    if (path === "/account") {
      return Response.json({ id: "acct_test", charges_enabled: true, country: "US", default_currency: "usd" });
    }
    if (path.startsWith("/webhook_endpoints")) {
      return this.webhooks(method, path, form);
    }
    if (path.startsWith("/refunds")) {
      return this.refundCall(method, path, url, form, new Headers(init.headers).get("Idempotency-Key") ?? "");
    }
    return this.intentCall(path, form);
  }

  private webhooks(method: string, path: string, form: URLSearchParams): Response {
    if (method === "GET") {
      return Response.json({ data: [...this.endpoints.values()], has_more: false });
    }
    if (method === "DELETE") {
      const id = path.split("/").pop() ?? "";
      this.endpoints.delete(id);
      return Response.json({ id, deleted: true });
    }
    const endpoint = { id: `we_${randomUUID().slice(0, 8)}`, url: form.get("url") ?? "", secret: "whsec_integration0000" };
    this.endpoints.set(endpoint.id, endpoint);
    return Response.json(endpoint);
  }

  private refundCall(method: string, path: string, url: URL, form: URLSearchParams, key: string): Response {
    if (method === "GET") {
      const id = path.split("/")[2];
      const all = [...this.refunds.values()];
      const found = all.find((refund) => refund.id === id);
      const list = all.filter((refund) => refund.payment_intent === url.searchParams.get("payment_intent"));
      return Response.json(id ? found : { data: list, has_more: false });
    }
    if (this.refund === "unreachable") {
      throw new Error("socket hang up");
    }
    if (this.refund === "refused") {
      return Response.json({ error: { type: "invalid_request_error", message: "Insufficient funds in your Stripe balance." } }, { status: 400 });
    }
    const refund = this.refunds.get(key) ?? {
      id: `re_${randomUUID().slice(0, 8)}`,
      object: "refund",
      amount: Number(form.get("amount")),
      status: this.refund === "pending" ? "pending" : "succeeded",
      payment_intent: form.get("payment_intent"),
      metadata: { refund_id: form.get("metadata[refund_id]") ?? "" },
    };
    this.refunds.set(key, refund as StripeRefund);
    if (this.refund === "lost") {
      throw new Error("socket hang up");
    }
    return Response.json(refund);
  }

  private intentCall(path: string, form: URLSearchParams): Response {
    if (path === "/payment_intents") {
      const id = `pi_${randomUUID().replace(/-/g, "")}`;
      const intent: Json = {
        id,
        object: "payment_intent",
        amount: Number(form.get("amount")),
        amount_received: 0,
        currency: form.get("currency"),
        status: "requires_payment_method",
        client_secret: "secret",
        metadata: { order_id: form.get("metadata[order_id]") },
      };
      this.intents.set(id, intent as unknown as StripePaymentIntent);
      return Response.json(intent);
    }
    const id = path.split("/")[2] ?? "";
    if (path.endsWith("/cancel")) {
      if (this.payBeforeCancel) {
        this.pay(id);
        return Response.json({ error: { type: "invalid_request_error", message: "Already succeeded" } }, { status: 400 });
      }
      this.intents.set(id, { ...(this.intents.get(id) as StripePaymentIntent), status: "canceled" });
      if (this.loseCancelAnswer) {
        throw new Error("socket hang up");
      }
    }
    return Response.json(this.intents.get(id));
  }
}

/** The admin of TEST_ACTOR as a stored account (refund rows reference it). */
export async function insertTestActor(): Promise<void> {
  await pool.query(
    `INSERT INTO account (id, name, email, password_hash, role) VALUES ($1, 'Test Admin', $2, 'not-a-hash', 'SUPER_ADMIN')
     ON CONFLICT DO NOTHING`,
    [TEST_ACTOR.id, TEST_ACTOR.email],
  );
}

/** A card order of 2 items (stock 5) with its PaymentIntent open at Stripe. */
export async function openCardOrder() {
  await enableCardPayments();
  await pool.query("UPDATE payment_settings SET stripe_secret_key_enc = $1 WHERE id = 1", [sealSecret("sk_test_integration0000")]);
  const productId = await insertProduct({ stock: 5 });
  const { order } = await checkout(checkoutInput([{ productId, quantity: 2 }], CARD_EMAIL, "online"), null, randomUUID());
  await cardPaymentService.session(order.orderNumber, CARD_EMAIL);
  const attempt = await pool.query<{ provider_intent_id: string }>("SELECT provider_intent_id FROM payment_attempt WHERE sales_order_id = $1", [order.id]);
  return { order, productId, intentId: attempt.rows[0]?.provider_intent_id ?? "" };
}

export async function paidCardOrder(stripe: FakeStripe) {
  const placed = await openCardOrder();
  await applyPaymentIntent(stripe.pay(placed.intentId));
  return placed;
}

/** A refund made by hand in the Stripe Dashboard. */
export function dashboardRefund(intentId: string, amount: number, status = "succeeded"): StripeRefund {
  return { id: `re_${randomUUID().slice(0, 8)}`, object: "refund", amount, status, payment_intent: intentId, metadata: {} } as StripeRefund;
}

export function dispute(intentId: string, amount: number, status: string, id = "dp_1"): StripeDispute {
  return { id, amount, status, reason: "product_not_received", payment_intent: intentId };
}

export async function orderState(id: string) {
  const result = await pool.query<{ status: string; payment_status: string; paid: string; refunded: string; deleted: boolean }>(
    `SELECT status, payment_status, amount_paid::text AS paid, amount_refunded::text AS refunded, deleted_at IS NOT NULL AS deleted
     FROM sales_order WHERE id = $1`,
    [id],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error(`Order ${id} missing`);
  }
  return row;
}

/** Subjects of the queued emails, oldest first. */
export async function emailSubjects(): Promise<string[]> {
  const result = await pool.query<{ subject: string }>(
    "SELECT payload->>'subject' AS subject FROM outbox WHERE payload ? 'subject' ORDER BY created_at, id",
  );
  return result.rows.map((row) => row.subject);
}

export async function countEmails(subjectPart: string): Promise<number> {
  return (await emailSubjects()).filter((subject) => subject.includes(subjectPart)).length;
}
