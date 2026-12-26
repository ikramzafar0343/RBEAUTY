import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { deleteBlockReason, fulfilmentBlockReason, heldPayment, orderPaymentText, paymentStatusLabel } from "@/constants/order-status";

const card = (paymentStatus: string, amountPaid = 0, amountRefunded = 0) => ({ paymentMethod: "online", paymentStatus, amountPaid, amountRefunded });
const cash = { paymentMethod: "cod", paymentStatus: "not_required", amountPaid: 0, amountRefunded: 0 };

describe("order payment rules", () => {
  it("names the payment that was really used", () => {
    assert.equal(orderPaymentText(cash), "Cash on delivery");
    assert.equal(orderPaymentText(card("paid")), "Paid by card");
    assert.equal(orderPaymentText(card("refunded")), "Card payment refunded");
    assert.equal(orderPaymentText(card("awaiting_payment")), "Card payment not completed yet");
  });

  it("lets only paid card orders move forward", () => {
    assert.equal(fulfilmentBlockReason(cash, "processing"), null);
    assert.equal(fulfilmentBlockReason(card("paid"), "shipped"), null);
    assert.equal(fulfilmentBlockReason(card("partially_refunded"), "shipped"), null);
    for (const status of ["awaiting_payment", "processing", "canceled", "refunded", "disputed"]) {
      assert.ok(fulfilmentBlockReason(card(status), "shipped"), status);
    }
    assert.equal(fulfilmentBlockReason(card("refunded"), "delivered"), null);
    assert.equal(fulfilmentBlockReason(card("awaiting_payment"), "cancelled"), null);
  });

  it("explains why a card order can't move forward", () => {
    assert.match(fulfilmentBlockReason(card("awaiting_payment"), "processing") ?? "", /once the payment is confirmed/);
    assert.match(fulfilmentBlockReason(card("canceled"), "processing") ?? "", /payment was canceled/);
    assert.match(fulfilmentBlockReason(card("not_required"), "processing") ?? "", /no card payment on record/);
    assert.match(fulfilmentBlockReason(card("paid", 20), "processing", 0) ?? "", /waiting for Stripe/);
    assert.equal(fulfilmentBlockReason(card("paid", 20), "processing", 5), null);
    assert.equal(fulfilmentBlockReason(card("paid", 20), "delivered", 0), null);
  });

  it("does not call an old card order cash on delivery", () => {
    assert.equal(paymentStatusLabel(cash), "Cash on delivery");
    assert.equal(paymentStatusLabel(card("not_required")), "No card payment recorded");
    assert.equal(paymentStatusLabel(card("paid")), "Paid");
    assert.equal(orderPaymentText(card("not_required")), "No card payment recorded");
  });

  it("protects orders that can be paid or hold money from deletion", () => {
    assert.equal(deleteBlockReason(cash), null);
    assert.equal(deleteBlockReason(card("canceled")), null);
    assert.equal(deleteBlockReason(card("refunded", 20.1, 20.1)), null);
    for (const order of [card("awaiting_payment"), card("processing"), card("paid", 20), card("partially_refunded", 20, 5), card("disputed", 20)]) {
      assert.ok(deleteBlockReason(order), order.paymentStatus);
    }
    assert.equal(heldPayment(card("partially_refunded", 20.1, 0.2)), 19.9);
  });
});
