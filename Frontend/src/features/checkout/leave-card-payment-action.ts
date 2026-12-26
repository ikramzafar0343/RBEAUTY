"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { orderNumberSchema } from "@/lib/api/path";
import { paymentService } from "@/lib/api/payments";
import { readCart, writeCart } from "@/lib/cart-cookie";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { readOrderReceipt } from "@/lib/order-receipt-cookie";
import { restoreBagLines } from "@/lib/restore-bag";
import { revalidateCatalog } from "@/lib/revalidate-storefront";
import { cartStateSchema } from "@/schemas/order";

const inputSchema = z.object({ orderNumber: orderNumberSchema, destination: z.enum(["checkout", "cancelled"]) });

/**
 * Leaves the card step without paying: cancels the unpaid order and returns its items to the bag.
 * If the payment went through meanwhile, the customer sees the order instead. Only the browser
 * holding this order's receipt cookie can do this.
 */
export async function leaveCardPaymentAction(
  orderNumber: string,
  destination: "checkout" | "cancelled",
): Promise<{ error: string }> {
  const input = inputSchema.safeParse({ orderNumber, destination });
  const receipt = await readOrderReceipt();
  if (!input.success || !receipt || receipt.orderNumber !== input.data.orderNumber.toUpperCase()) {
    return { error: "This payment page has expired. Your order cancels itself if it is not paid." };
  }
  let target = `/order-confirmation/${encodeURIComponent(receipt.orderNumber)}`;
  try {
    const order = await paymentService.cancelCardOrder(receipt.orderNumber, receipt.email);
    if (order.paymentStatus === "canceled") {
      const bag = await readCart();
      await writeCart(cartStateSchema.parse({ items: restoreBagLines(bag.items, order.items) }));
      // The reserved stock is free again.
      revalidateCatalog();
      if (input.data.destination === "checkout") {
        target = `/checkout?order=${encodeURIComponent(receipt.orderNumber)}`;
      }
    }
  } catch (error) {
    return { error: toUserErrorMessage(error, "checkout.leaveCardPayment") };
  }
  redirect(target);
}
