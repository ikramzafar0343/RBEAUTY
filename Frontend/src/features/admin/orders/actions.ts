"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { ORDER_STATUS } from "@/constants/order-status";
import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { orderService } from "@/lib/api/orders";
import type { RefundRecord } from "@/lib/api/payments";
import { AppError } from "@/lib/app-error";
import { parseSchema } from "@/lib/parse-schema";
import { revalidateCatalog } from "@/lib/revalidate-storefront";

const orderIdSchema = z.uuid();
const forwardStatusSchema = z.enum([ORDER_STATUS.PROCESSING, ORDER_STATUS.SHIPPED, ORDER_STATUS.DELIVERED]);

const trackingSchema = z.object({
  trackingNumber: z.string().trim().max(120),
  trackingUrl: z
    .string()
    .trim()
    .max(2_000)
    .refine((value) => value === "" || /^https?:\/\//i.test(value), "Tracking link must start with https://"),
});

/** Shows the order's real state after a refused change; the message of the API explains the refusal. */
function refreshOnConflict(error: unknown): void {
  if (error instanceof AppError && error.statusCode === 409) {
    refresh();
  }
}

export async function updateOrderStatusAction(orderId: string, status: string): Promise<ActionResult> {
  return runAdminAction(["MANAGE_ORDERS"], "admin.order.status", async () => {
    try {
      await orderService.updateStatus(parseSchema(orderIdSchema, orderId), parseSchema(forwardStatusSchema, status));
    } catch (error) {
      refreshOnConflict(error);
      throw error;
    }
    refresh();
    return null;
  });
}

/** `refund` decides about a held card payment; null when the order holds none. Returns the refund. */
export async function cancelOrderAction(orderId: string, refund: boolean | null): Promise<ActionResult<RefundRecord | null>> {
  return runAdminAction(["MANAGE_ORDERS"], "admin.order.cancel", async () => {
    let result;
    try {
      result = await orderService.cancel(parseSchema(orderIdSchema, orderId), parseSchema(z.boolean().nullable(), refund));
    } catch (error) {
      refreshOnConflict(error);
      throw error;
    }
    // Cancelling can release stock back to the shop.
    revalidateCatalog();
    refresh();
    return result.refund;
  });
}

export async function updateOrderTrackingAction(
  orderId: string,
  input: { trackingNumber: string; trackingUrl: string },
): Promise<ActionResult> {
  return runAdminAction(["MANAGE_ORDERS"], "admin.order.tracking", async () => {
    const tracking = parseSchema(trackingSchema, input);
    await orderService.updateTracking(parseSchema(orderIdSchema, orderId), tracking.trackingNumber, tracking.trackingUrl);
    refresh();
    return null;
  });
}

export async function deleteOrderAction(orderId: string): Promise<ActionResult> {
  return runAdminAction(["DELETE_ORDERS"], "admin.order.delete", async () => {
    await orderService.remove(parseSchema(orderIdSchema, orderId));
    // Deleting a pending order releases its stock.
    revalidateCatalog();
    return null;
  });
}
