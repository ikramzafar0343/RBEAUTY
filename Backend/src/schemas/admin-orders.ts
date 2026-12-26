import { z } from "zod";

import { PAYMENT_STATUS } from "@/constants/order-status";
import { myOrdersQuerySchema } from "@/schemas/order";

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const orderFilterFields = {
  paymentStatus: z.enum(Object.values(PAYMENT_STATUS) as [string, ...string[]]).optional(),
  /** Calendar days (inclusive) in `timeZone`. */
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  timeZone: z.string().max(60).refine(isTimeZone, "Unknown time zone").default("UTC"),
};

/** Admin order list: search (number, name, email, phone), status, payment status and dates. */
export const adminOrdersQuerySchema = myOrdersQuerySchema.extend(orderFilterFields);

/** The same filters without paging, for the CSV export. */
export const adminOrdersExportSchema = myOrdersQuerySchema.pick({ status: true, search: true }).extend(orderFilterFields);

export type AdminOrderFilters = z.infer<typeof adminOrdersExportSchema>;
