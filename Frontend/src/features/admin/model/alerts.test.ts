import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type AdminAlerts, badgeCount, deliveryProblems, titleWithCount, totalAlerts } from "@/features/admin/model/alerts";

const ok = { configured: true, failed: 0, skipped: 0, stuck: 0 };
const alerts: AdminAlerts = { orders: 2, messages: 1, chats: 4, delivery: { days: 7, email: ok, whatsapp: ok } };

describe("admin alerts", () => {
  it("maps counts to menu entries and the page title", () => {
    assert.deepEqual(["orders", "messages", "support", "products"].map((id) => badgeCount(alerts, id)), [2, 1, 4, 0]);
    assert.equal(totalAlerts(alerts), 7);
    assert.equal(titleWithCount("Orders · Admin", 7), "(7) Orders · Admin");
    assert.equal(titleWithCount("(7) Orders · Admin", 120), "(99+) Orders · Admin");
    assert.equal(titleWithCount("(99+) Orders · Admin", 0), "Orders · Admin");
  });

  it("stays quiet while everything is delivered, and for roles without delivery data", () => {
    assert.deepEqual(deliveryProblems(alerts), []);
    assert.deepEqual(deliveryProblems({ ...alerts, delivery: null }), []);
  });

  it("reports switched-off email, failed messages and a stopped worker", () => {
    const problems = deliveryProblems({
      ...alerts,
      delivery: { days: 7, email: { configured: false, failed: 0, skipped: 3, stuck: 1 }, whatsapp: { ...ok, failed: 1 } },
    });
    assert.deepEqual(problems.map((item) => item.id), ["email-off", "whatsapp-failed", "stuck"]);
    assert.match(problems[0]?.title ?? "", /3 emails not sent/);
  });

  it("names an unconnected WhatsApp without a count that grows with every order", () => {
    const whatsapp = { configured: false, failed: 0, skipped: 12, stuck: 0 };
    const [problem] = deliveryProblems({ ...alerts, delivery: { days: 7, email: ok, whatsapp } });
    assert.equal(problem?.id, "whatsapp-failed");
    assert.doesNotMatch(`${problem?.title} ${problem?.help}`, /\d/);
  });
});
