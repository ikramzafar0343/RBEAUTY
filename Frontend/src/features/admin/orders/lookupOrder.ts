import "server-only";

import { orderService } from "@/lib/api/orders";
import { orderNumberSchema } from "@/lib/api/path";
import { AppError } from "@/lib/app-error";

export type OrderLookup = { found: true; orderNumber: string } | { found: false; message: string };

/**
 * Exact order-number lookup for the Orders search box. The admin list endpoint has no text
 * search, so the box jumps straight to the order instead of filtering the table.
 */
export async function lookupOrderNumber(input: string): Promise<OrderLookup> {
  const candidate = input.replace(/^#/, "").trim().toUpperCase();
  if (!orderNumberSchema.safeParse(candidate).success) {
    return { found: false, message: `"${input}" isn't an order number. Order numbers look like MSF-260101-AB12CD.` };
  }
  try {
    const order = await orderService.getByOrderNumber(candidate);
    return { found: true, orderNumber: order.orderNumber };
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      return { found: false, message: `No order #${candidate} was found.` };
    }
    throw error;
  }
}
