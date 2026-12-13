"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { ORDER_STATUS, type OrderStatus } from "@/constants/order-status";
import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { orderService } from "@/lib/api/orders";
import { AppError } from "@/lib/app-error";
import { parseSchema } from "@/lib/parse-schema";
import { revalidateCatalog } from "@/lib/revalidate-storefront";

const orderIdSchema = z.uuid();
const statusSchema = z.enum(Object.values(ORDER_STATUS) as [OrderStatus, ...OrderStatus[]]);

const trackingSchema = z.object({
  trackingNumber: z.string().trim().max(120),
  trackingUrl: z
    .string()
    .trim()
    .max(2_000)
    .refine((value) => value === "" || /^https?:\/\//i.test(value), "Tracking link must start with https://"),
});

export async function updateOrderStatusAction(orderId: string, status: string): Promise<ActionResult> {
  return runAdminAction(["MANAGE_ORDERS"], "admin.order.status", async () => {
    try {
      await orderService.updateStatus(parseSchema(orderIdSchema, orderId), parseSchema(statusSchema, status));
    } catch (error) {
      // 409 INVALID_STATE_TRANSITION: someone else moved the order on first.
      if (error instanceof AppError && error.statusCode === 409) {
        refresh();
        throw AppError.conflict("This order's status was changed by someone else. The page now shows its latest status.");
      }
      throw error;
    }
    // Cancelling can release stock back to the shop.
    revalidateCatalog();
    refresh();
    return null;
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
