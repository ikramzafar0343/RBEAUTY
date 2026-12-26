import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";

import { orderReceiptCookieName } from "@/constants/cookies";
import { clientCookieOptions, decodeSignedCookie, encodeSignedCookie } from "@/lib/signed-cookie";

const receiptSchema = z.object({
  orderNumber: z.string(),
  email: z.string(),
  exp: z.number(),
  /** Key of the checkout form that placed the order: recognises a repeated submit after the bag was emptied. */
  intentKey: z.string().optional(),
});

export type OrderReceipt = z.infer<typeof receiptSchema>;

const RECEIPT_MAX_AGE_SECONDS = 60 * 60;

/** Lets a guest view the confirmation page of the order they just placed (1 hour). */
export async function writeOrderReceipt(orderNumber: string, email: string, intentKey: string): Promise<void> {
  const store = await cookies();
  const receipt: OrderReceipt = {
    orderNumber: orderNumber.toUpperCase(),
    email: email.toLowerCase().trim(),
    intentKey,
    exp: Date.now() + RECEIPT_MAX_AGE_SECONDS * 1000,
  };
  store.set(orderReceiptCookieName, encodeSignedCookie(receipt), clientCookieOptions(RECEIPT_MAX_AGE_SECONDS));
}

export async function readOrderReceipt(): Promise<OrderReceipt | null> {
  const store = await cookies();
  const receipt = decodeSignedCookie(store.get(orderReceiptCookieName)?.value, receiptSchema);
  return receipt && receipt.exp >= Date.now() ? receipt : null;
}
