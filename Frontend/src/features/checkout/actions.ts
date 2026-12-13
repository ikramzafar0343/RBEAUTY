"use server";

import { redirect } from "next/navigation";

import { orderService } from "@/lib/api/orders";
import { writeCart } from "@/lib/cart-cookie";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { fieldErrorMessages } from "@/lib/errors/user-message";
import { idempotencyKeySchema } from "@/lib/idempotency";
import { writeOrderReceipt } from "@/lib/order-receipt-cookie";
import { parseSchema } from "@/lib/parse-schema";
import { resolveAndPruneCart } from "@/lib/resolve-cart";
import { revalidateCatalog } from "@/lib/revalidate-storefront";
import { checkoutSchema } from "@/schemas/order";

const FIELD_NAMES = ["fullName", "email", "phone", "address", "city", "postalCode", "promoCode"] as const;

type FieldName = (typeof FIELD_NAMES)[number];

export type CheckoutActionState = {
  error?: string;
  fields?: Partial<Record<FieldName, string>>;
  values?: Partial<Record<FieldName, string>>;
};

function readValues(formData: FormData): Record<FieldName, string> {
  const entries = FIELD_NAMES.map((name) => [name, String(formData.get(name) ?? "")] as const);
  return Object.fromEntries(entries) as Record<FieldName, string>;
}

function isBotSubmission(formData: FormData): boolean {
  return Boolean(String(formData.get("hp_url") ?? "").trim() || String(formData.get("website") ?? "").trim());
}

export async function checkoutAction(formData: FormData): Promise<CheckoutActionState> {
  const values = readValues(formData);
  if (isBotSubmission(formData)) {
    return { error: "Unable to place this order.", values };
  }
  const paymentMethod = String(formData.get("paymentMethod") ?? "");
  if (paymentMethod !== "cod" && paymentMethod !== "online") {
    return { error: "Choose how you want to pay.", values };
  }
  const key = idempotencyKeySchema.safeParse(String(formData.get("idempotencyKey") ?? ""));
  if (!key.success) {
    return { error: "This checkout form has expired. Please refresh the page and try again.", values };
  }
  let orderNumber: string;
  let payByCard = false;
  try {
    const { items } = await resolveAndPruneCart({ persist: true });
    if (items.length === 0) {
      return { error: "Your bag is empty.", values };
    }
    const parsed = parseSchema(checkoutSchema, {
      ...values,
      paymentMethod,
      items,
      promoCode: values.promoCode.trim() || undefined,
    });
    const order = await orderService.checkout(parsed, key.data);
    // Stock was reserved: product pages must not keep showing the old quantity.
    revalidateCatalog();
    orderNumber = order.orderNumber;
    payByCard = order.paymentMethod === "online" && order.paymentStatus === "awaiting_payment";
    await writeOrderReceipt(order.orderNumber, order.email);
    await writeCart({ items: [] });
  } catch (error) {
    const fields = fieldErrorMessages(error, FIELD_NAMES);
    const hasFields = Object.keys(fields).length > 0;
    return {
      error: hasFields ? "Please correct the highlighted fields." : toUserErrorMessage(error, "checkout.placeOrder"),
      values,
      ...(hasFields ? { fields } : {}),
    };
  }
  // Card orders continue to the Stripe payment step; the receipt cookie proves this browser placed it.
  redirect(payByCard ? `/checkout/pay/${encodeURIComponent(orderNumber)}` : `/order-confirmation/${encodeURIComponent(orderNumber)}`);
}
