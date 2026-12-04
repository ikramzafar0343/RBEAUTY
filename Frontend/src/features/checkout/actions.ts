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
  if (String(formData.get("paymentMethod") ?? "") !== "cod") {
    return { error: "Cash on delivery is the only payment method available.", values };
  }
  const key = idempotencyKeySchema.safeParse(String(formData.get("idempotencyKey") ?? ""));
  if (!key.success) {
    return { error: "This checkout form has expired. Please refresh the page and try again.", values };
  }
  let orderNumber: string;
  try {
    const { items } = await resolveAndPruneCart({ persist: true });
    if (items.length === 0) {
      return { error: "Your bag is empty.", values };
    }
    const parsed = parseSchema(checkoutSchema, {
      ...values,
      paymentMethod: "cod",
      items,
      promoCode: values.promoCode.trim() || undefined,
    });
    const order = await orderService.checkout(parsed, key.data);
    orderNumber = order.orderNumber;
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
  redirect(`/order-confirmation/${encodeURIComponent(orderNumber)}`);
}
