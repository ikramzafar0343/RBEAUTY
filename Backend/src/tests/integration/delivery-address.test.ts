import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { sealSecret } from "@/lib/secret-box";
import { saveAddressSchema } from "@/schemas/address";
import { closePool, pool } from "@/server/database/pool";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { addressService } from "@/server/services/address/address.service";
import { checkout } from "@/server/services/orders/checkout.service";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";
import { checkoutInput, enableCardPayments, insertProduct, resetData } from "@/tests/integration/support/fixtures";

const EMAIL = "buyer@example.com";

describe("delivery address (real PostgreSQL)", () => {
  beforeEach(resetData);
  after(closePool);

  it("stores state and apartment on the order", async () => {
    const productId = await insertProduct({ stock: 5 });
    const { order } = await checkout(checkoutInput([{ productId, quantity: 1 }]), null, randomUUID());
    const expected = { address: "1600 W Madison St", address2: "Apt 4", city: "Chicago", state: "IL", postalCode: "60612" };
    assert.deepEqual(order.shipping, expected);
    assert.deepEqual((await orderQueries.findByEmailAndNumber(order.orderNumber, EMAIL))?.shipping, expected);
    assert.equal(order.phone, "+1 301-555-0123");
  });

  it("still loads and expires an unpaid order from before states were collected", async () => {
    const productId = await insertProduct({ stock: 5 });
    await enableCardPayments();
    const { order } = await checkout(checkoutInput([{ productId, quantity: 1 }], EMAIL, "online"), null, randomUUID());
    await pool.query("UPDATE sales_order SET shipping_state = NULL, shipping_address2 = NULL WHERE id = $1", [order.id]);
    const old = await orderQueries.findByEmailAndNumber(order.orderNumber, EMAIL);
    assert.equal(old?.shipping.state, null);
    await pool.query("UPDATE payment_settings SET stripe_secret_key_enc = $1 WHERE id = 1", [sealSecret("sk_test_integration0000")]);
    await pool.query("UPDATE payment_attempt SET created_at = now() - interval '2 hours', expires_at = now() - interval '1 minute'");
    assert.equal((await cardPaymentService.reconcileOpenAttempts()).canceled, 1);
    assert.equal((await orderQueries.findById(order.id))?.status, "cancelled");
  });

  it("saves and edits an address that checkout accepts unchanged", async () => {
    const email = `address-${randomUUID()}@example.com`;
    const account = await pool.query<{ id: string }>(
      "INSERT INTO account (name, email, password_hash, role) VALUES ('Dana Smith', $1, 'x', 'CUSTOMER') RETURNING id",
      [email],
    );
    const accountId = account.rows[0]?.id ?? "";
    const input = saveAddressSchema.parse({
      label: "Shop", fullName: "Dana O\u2019Brien", phone: "3015550123 x7", address: "PO Box 9", address2: "", city: "Coeur d\u2019Alene", state: "ID", postalCode: "83814",
    });
    const saved = await addressService.save(accountId, input);
    assert.deepEqual([saved.state, saved.address2, saved.city], ["ID", null, "Coeur d'Alene"]);
    const edited = await addressService.save(accountId, { ...input, id: saved.id, address2: "Suite 2" });
    assert.equal(edited.address2, "Suite 2");
    assert.doesNotThrow(() =>
      checkoutInput([{ productId: randomUUID(), quantity: 1 }], email, "cod", {
        fullName: edited.full_name, phone: edited.phone, address: edited.address, address2: edited.address2,
        city: edited.city, state: edited.state, postalCode: edited.postal_code,
      }),
    );
    await pool.query("DELETE FROM account WHERE id = $1", [accountId]);
  });
});
