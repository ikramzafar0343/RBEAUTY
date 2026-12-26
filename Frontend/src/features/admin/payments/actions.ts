"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { paymentService, type PaymentSettings, type RefundRecord } from "@/lib/api/payments";
import { parseSchema } from "@/lib/parse-schema";
import { revalidatePaymentMethods } from "@/lib/revalidate-storefront";

const version = z.number().int().min(1);
const key = z.string().trim().max(300);

const keysSchema = z.object({
  publishableKey: key,
  secretKey: key,
  webhookSecret: key,
  confirmOpenPayments: z.boolean(),
  version,
});

/** Saves only the keys that were typed (blank fields keep the stored value). */
export async function savePaymentKeysAction(input: z.input<typeof keysSchema>): Promise<ActionResult<PaymentSettings>> {
  return runAdminAction(["MANAGE_INTEGRATIONS"], "admin.payments.keys", async () => {
    const body = parseSchema(keysSchema, input);
    const payload: { publishableKey?: string; secretKey?: string; webhookSecret?: string; confirmOpenPayments: boolean; version: number } = {
      version: body.version,
      confirmOpenPayments: body.confirmOpenPayments,
    };
    if (body.publishableKey) {
      payload.publishableKey = body.publishableKey;
    }
    if (body.secretKey) {
      payload.secretKey = body.secretKey;
    }
    if (body.webhookSecret) {
      payload.webhookSecret = body.webhookSecret;
    }
    const result = await paymentService.saveKeys(payload);
    revalidatePaymentMethods();
    refresh();
    return result;
  });
}

export async function testStripeAction(currentVersion: number): Promise<ActionResult<PaymentSettings>> {
  return runAdminAction(["MANAGE_INTEGRATIONS"], "admin.payments.test", async () => {
    const result = await paymentService.testConnection(parseSchema(version, currentVersion));
    revalidatePaymentMethods();
    refresh();
    return result;
  });
}

export async function setupStripeWebhookAction(currentVersion: number): Promise<ActionResult<PaymentSettings>> {
  return runAdminAction(["MANAGE_INTEGRATIONS"], "admin.payments.webhook", async () => {
    const result = await paymentService.setupWebhook(parseSchema(version, currentVersion));
    revalidatePaymentMethods();
    refresh();
    return result;
  });
}

const methodsSchema = z.object({ codEnabled: z.boolean(), cardEnabled: z.boolean(), version });

export async function setPaymentMethodsAction(input: z.input<typeof methodsSchema>): Promise<ActionResult<PaymentSettings>> {
  return runAdminAction(["MANAGE_INTEGRATIONS"], "admin.payments.methods", async () => {
    const result = await paymentService.setMethods(parseSchema(methodsSchema, input));
    revalidatePaymentMethods();
    refresh();
    return result;
  });
}

const refundSchema = z.object({
  orderId: z.uuid(),
  amount: z.number().positive().max(1_000_000),
  reason: z.string().trim().max(300),
  requestKey: z.uuid(),
});

export async function refundOrderAction(input: z.input<typeof refundSchema>): Promise<ActionResult<RefundRecord>> {
  return runAdminAction(["REFUND_ORDERS"], "admin.orders.refund", async () => {
    const body = parseSchema(refundSchema, input);
    try {
      return await paymentService.refund(body.orderId, { amount: body.amount, reason: body.reason, requestKey: body.requestKey });
    } finally {
      // Failed and unanswered refunds are listed on the order too.
      refresh();
    }
  });
}
