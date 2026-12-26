"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { UNCERTAIN_ORDER_MESSAGE } from "@/features/checkout/checkout-intent";
import { orderService } from "@/lib/api/orders";
import { type PromoQuote, promoService } from "@/lib/api/promo";
import { AppError } from "@/lib/app-error";
import { readCart, writeCart } from "@/lib/cart-cookie";
import { reportError, toUserErrorMessage } from "@/lib/errors/action-error";
import { fieldErrorMessages } from "@/lib/errors/user-message";
import { idempotencyKeySchema } from "@/lib/idempotency";
import { readOrderReceipt, writeOrderReceipt } from "@/lib/order-receipt-cookie";
import { parseSchema } from "@/lib/parse-schema";
import { revalidateCatalog, revalidateStorefront } from "@/lib/revalidate-storefront";
import { checkoutSchema } from "@/schemas/order";
import { ERROR_CODES } from "@/types/api";

const FIELD_NAMES = ["fullName", "email", "phone", "address", "address2", "city", "state", "postalCode", "promoCode"] as const;

type FieldName = (typeof FIELD_NAMES)[number];

export type CheckoutActionState = {
  error?: string;
  fields?: Partial<Record<FieldName, string>>;
  /** No answer about the order: it may exist, so the form must be sent again with the same key. */
  uncertain?: boolean;
  /** An order with this form's key exists with other details: only a refreshed page may order again. */
  keyUsed?: boolean;
  /** Prices moved: the page shows the new ones and a promo code has to be priced again. */
  repriced?: boolean;
};

function readValues(formData: FormData): Record<FieldName, string> {
  const entries = FIELD_NAMES.map((name) => [name, String(formData.get(name) ?? "")] as const);
  return Object.fromEntries(entries) as Record<FieldName, string>;
}

function isBotSubmission(formData: FormData): boolean {
  return Boolean(String(formData.get("hp_url") ?? "").trim() || String(formData.get("website") ?? "").trim());
}

function failedCheckout(error: unknown): CheckoutActionState {
  const fields = fieldErrorMessages(error, FIELD_NAMES);
  if (Object.keys(fields).length > 0) {
    return { error: "Please correct the highlighted fields.", fields };
  }
  const code = error instanceof AppError ? error.code : null;
  if (code === ERROR_CODES.UPSTREAM_TIMEOUT || code === ERROR_CODES.UPSTREAM_INVALID) {
    reportError(error, "checkout.placeOrder");
    return { error: UNCERTAIN_ORDER_MESSAGE, uncertain: true };
  }
  const message = toUserErrorMessage(error, "checkout.placeOrder");
  if (code === ERROR_CODES.PRICE_CHANGED) {
    revalidateStorefront();
    refresh();
    return { error: message, repriced: true };
  }
  if (code === ERROR_CODES.OUT_OF_STOCK || code === ERROR_CODES.VALIDATION_FAILED) {
    // Marks the item that can no longer be bought in the order summary.
    refresh();
  }
  return code === ERROR_CODES.IDEMPOTENCY_KEY_REUSED ? { error: message, keyUsed: true } : { error: message };
}

/** Errors come back as state; the form keeps what was typed. Success redirects. */
export async function checkoutAction(formData: FormData): Promise<CheckoutActionState> {
  if (isBotSubmission(formData)) {
    return { error: "Unable to place this order." };
  }
  const paymentMethod = String(formData.get("paymentMethod") ?? "");
  if (paymentMethod !== "cod" && paymentMethod !== "online") {
    return { error: "Choose how you want to pay." };
  }
  const key = idempotencyKeySchema.safeParse(String(formData.get("idempotencyKey") ?? ""));
  if (!key.success) {
    return { error: "This checkout form has expired. Please refresh the page and try again." };
  }
  let target: string;
  try {
    const { items } = await readCart();
    if (items.length === 0) {
      const receipt = await readOrderReceipt();
      if (receipt?.intentKey !== key.data) {
        return { error: "Your bag is empty." };
      }
      // The order went through, but its answer never reached the browser.
      target = `/order-confirmation/${encodeURIComponent(receipt.orderNumber)}`;
    } else {
      const values = readValues(formData);
      // Every line is sent: the API names the ones that cannot be bought instead of dropping them.
      const input = parseSchema(checkoutSchema, {
        ...values,
        paymentMethod,
        items,
        promoCode: values.promoCode.trim() || undefined,
        expectedTotal: Number(formData.get("expectedTotal")),
      });
      const order = await orderService.checkout(input, key.data);
      // Stock was reserved: product pages must not keep showing the old quantity.
      revalidateCatalog();
      await writeOrderReceipt(order.orderNumber, order.email, key.data);
      await writeCart({ items: [] });
      // Card orders continue to the Stripe payment step; the receipt cookie proves this browser placed it.
      const payByCard = order.paymentMethod === "online" && order.paymentStatus === "awaiting_payment";
      target = `/${payByCard ? "checkout/pay" : "order-confirmation"}/${encodeURIComponent(order.orderNumber)}`;
    }
  } catch (error) {
    return failedCheckout(error);
  }
  redirect(target);
}

/** Prices this browser's bag with a promo code. Nothing is saved; checkout checks the code again. */
export async function quotePromoAction(code: string, email: string): Promise<{ quote: PromoQuote } | { error: string }> {
  try {
    const { items } = await readCart();
    const validEmail = z.email().safeParse(email.trim());
    return {
      quote: await promoService.quote({
        promoCode: code,
        items: items.map(({ productId, quantity }) => ({ productId, quantity })),
        ...(validEmail.success ? { email: validEmail.data } : {}),
      }),
    };
  } catch (error) {
    return { error: toUserErrorMessage(error, "checkout.promo") };
  }
}
