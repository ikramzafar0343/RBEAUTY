import { STORE_TIME_ZONE } from "@/features/admin/model/dates";
import { parseOrderFilters, toApiFilters } from "@/features/admin/orders/orderFilters";
import { type OrderExportRow, orderService } from "@/lib/api/orders";
import { toCsv } from "@/lib/csv";
import { csvResponse, errorResponse, jsonResponse } from "@/lib/http/route-response";

const storeTime = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: STORE_TIME_ZONE });

const COLUMNS: ReadonlyArray<readonly [string, (row: OrderExportRow) => string]> = [
  ["Order", (row) => row.orderNumber],
  ["Date", (row) => storeTime.format(new Date(row.createdAt))],
  ["Status", (row) => row.status],
  ["Payment method", (row) => row.paymentMethod],
  ["Payment status", (row) => row.paymentStatus],
  ["Customer", (row) => row.customer],
  ["Email", (row) => row.email],
  ["Phone", (row) => row.phone],
  ["Address", (row) => row.address],
  ["Apartment, suite or unit", (row) => row.address2],
  ["City", (row) => row.city],
  ["State", (row) => row.state],
  ["ZIP code", (row) => row.postalCode],
  ["Items", (row) => row.items],
  ["Subtotal", (row) => row.subtotal],
  ["Discount", (row) => row.discount],
  ["Shipping", (row) => row.shipping],
  ["Tax", (row) => row.tax],
  ["Total", (row) => row.total],
  ["Paid", (row) => row.amountPaid],
  ["Refunded", (row) => row.amountRefunded],
  ["Currency", (row) => row.currency],
  ["Tracking number", (row) => row.trackingNumber],
];

/** CSV of the orders matching the list's filters. The API checks MANAGE_ORDERS. */
export async function GET(request: Request): Promise<Response> {
  const filters = parseOrderFilters(Object.fromEntries(new URL(request.url).searchParams));
  try {
    const { orders, truncated, limit } = await orderService.exportAdmin(toApiFilters(filters));
    if (truncated) {
      return jsonResponse({ error: `More than ${limit} orders match. Choose a shorter date range and export again.` }, 422);
    }
    return csvResponse(toCsv(COLUMNS.map(([title]) => title), orders.map((row) => COLUMNS.map(([, cell]) => cell(row)))), "orders.csv");
  } catch (error) {
    return errorResponse(error, "admin.orders.export");
  }
}
