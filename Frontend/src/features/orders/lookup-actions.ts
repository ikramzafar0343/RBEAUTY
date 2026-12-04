"use server";

import { z } from "zod";

import { orderService } from "@/lib/api/orders";
import { orderNumberSchema } from "@/lib/api/path";
import { AppError } from "@/lib/app-error";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { parseSchema } from "@/lib/parse-schema";
import { emailSchema } from "@/schemas/common";
import type { OrderRecord } from "@/types/order";

const lookupSchema = z.object({ orderNumber: orderNumberSchema, email: emailSchema });

const NOT_FOUND_MESSAGE = "We could not find an order with that email and number.";

export async function lookupOrderAction(formData: FormData): Promise<{ error?: string; order?: OrderRecord }> {
  try {
    const input = parseSchema(lookupSchema, {
      orderNumber: String(formData.get("orderNumber") ?? ""),
      email: String(formData.get("email") ?? ""),
    });
    return { order: await orderService.lookupGuest(input.orderNumber, input.email) };
  } catch (error) {
    if (error instanceof AppError && (error.statusCode === 404 || error.statusCode === 400)) {
      return { error: NOT_FOUND_MESSAGE };
    }
    return { error: toUserErrorMessage(error, "orders.lookup") };
  }
}
