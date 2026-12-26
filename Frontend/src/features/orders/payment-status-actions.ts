"use server";

import { paymentService } from "@/lib/api/payments";
import { AppError } from "@/lib/app-error";
import { reportError } from "@/lib/errors/action-error";
import { readOrderReceipt } from "@/lib/order-receipt-cookie";

/** True while Stripe has not decided, or while we cannot find out (busy limit, slow service). */
export async function isPaymentOpenAction(): Promise<boolean> {
  const receipt = await readOrderReceipt();
  if (!receipt) {
    return false;
  }
  try {
    return (await paymentService.status(receipt.orderNumber, receipt.email)).open;
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      return false;
    }
    if (!(error instanceof AppError && error.statusCode === 429)) {
      reportError(error, "orders.paymentStatus");
    }
    return true;
  }
}
