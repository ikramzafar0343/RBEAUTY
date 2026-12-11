import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type AssistantDeps, answerCustomer, redactPersonalData } from "@/server/support/assistant-engine";

const deps: AssistantDeps = {
  faq: [{ question: "Can I return an item?", phrasings: ["send it back", "exchange"], answer: "Returns are accepted within 14 days." }],
  searchProducts: async (query) =>
    query.includes("clipper") ? [{ id: "p1", title: "Pro Clipper", price: 89, currency: "USD", image: null, inStock: true }] : [],
  lookupOrder: async (orderNumber, email) =>
    orderNumber === "MSF-261211-ABC123" && email === "a@example.com"
      ? { orderNumber, status: "shipped", paymentStatus: "paid", trackingNumber: "TRK1", trackingUrl: null }
      : null,
  deliveryText: async () => "Delivery costs $10.",
  paymentText: async () => "Pay by card or cash on delivery.",
};

describe("support assistant (Layer 1)", () => {
  it("hands off on request and on complaints", async () => {
    assert.equal((await answerCustomer("can I talk to a person please", deps)).kind, "handoff");
    const complaint = await answerCustomer("my clipper arrived damaged", deps);
    assert.ok(complaint.kind === "handoff" && complaint.reason === "complaint");
  });

  it("looks up an order only with number + email", async () => {
    const ask = await answerCustomer("where is my order?", deps);
    assert.ok(ask.kind === "answer" && ask.intent === "order_status" && !ask.order);
    const found = await answerCustomer("MSF-261211-abc123 a@example.com", deps);
    assert.ok(found.kind === "answer" && found.order?.trackingNumber === "TRK1");
    const wrong = await answerCustomer("MSF-261211-ABC123 b@example.com", deps);
    assert.ok(wrong.kind === "answer" && !wrong.order);
  });

  it("answers FAQ phrasings, delivery, payment and tolerates typos", async () => {
    const faq = await answerCustomer("can I send it back?", deps);
    assert.ok(faq.kind === "answer" && faq.body.includes("14 days"));
    const delivery = await answerCustomer("how much is delivery", deps);
    assert.ok(delivery.kind === "answer" && delivery.body === "Delivery costs $10.");
    const typo = await answerCustomer("what about shiping", deps);
    assert.ok(typo.kind === "answer" && typo.intent === "delivery");
    const payment = await answerCustomer("do you take card", deps);
    assert.ok(payment.kind === "answer" && payment.intent === "payment");
  });

  it("searches products and reports unmatched questions", async () => {
    const product = await answerCustomer("I need a clipper", deps);
    assert.ok(product.kind === "answer" && product.products?.[0]?.title === "Pro Clipper");
    assert.equal((await answerCustomer("zzqx qqwy", deps)).kind, "unmatched");
  });

  it("redacts personal data before any AI call", () => {
    assert.equal(redactPersonalData("I am a@b.com, call +1 (555) 123-4567 about MSF-261211-ABC123"), "I am [email], call [phone] about [order number]");
  });
});
