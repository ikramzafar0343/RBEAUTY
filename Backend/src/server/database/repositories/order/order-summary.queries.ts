import { query } from "@/server/database/query";

export type CurrencyTotals = { currency: string; orders: number; revenue: number; aov: number };

/** Orders whose money needs a decision by the shop. */
export type PaymentAlert = {
  orderNumber: string;
  kind: "disputed" | "cancelled_paid" | "wrong_amount";
  amount: number;
  currency: string;
};

export type OrderSummary = Omit<CurrencyTotals, "currency"> & {
  currency: string;
  /** Sales in other currencies; never added to the figures above. */
  otherCurrencies: CurrencyTotals[];
  /** Waiting for the shop: new orders that are paid or cash on delivery. */
  toFulfil: number;
  byStatus: Array<{ status: string; count: number }>;
  topSkus: Array<{ sku: string; name: string; units: number; revenue: number }>;
  paymentAlerts: PaymentAlert[];
};

/** An order the shop may pack: cash on delivery, or a card payment that arrived and was not returned. */
export const READY_TO_PACK = `(payment_method = 'cod' OR payment_status IN ('paid', 'partially_refunded'))`;

/**
 * A sale: not deleted or cancelled, and either cash on delivery or a card payment that was not fully
 * returned. Cash orders count their total, card orders what was paid minus refunds.
 */
const IS_SALE = `o.deleted_at IS NULL AND o.status <> 'cancelled' AND (o.payment_method = 'cod' OR o.amount_paid > o.amount_refunded)`;
const NET = `CASE WHEN o.payment_method = 'cod' THEN o.total ELSE o.amount_paid - o.amount_refunded END`;
const KEPT_SHARE = `CASE WHEN o.payment_method = 'cod' THEN 1 ELSE (o.amount_paid - o.amount_refunded) / NULLIF(o.amount_paid, 0) END`;
const IN_RANGE = `($1::int IS NULL OR o.created_at >= now() - make_interval(days => $1::int))`;

async function totalsByCurrency(days: number | null): Promise<CurrencyTotals[]> {
  const result = await query<{ currency: string; orders: string; revenue: string; aov: string }>(
    `SELECT o.currency, COUNT(*)::text AS orders, SUM(${NET})::text AS revenue, ROUND(AVG(${NET}), 2)::text AS aov
     FROM sales_order o WHERE ${IS_SALE} AND ${IN_RANGE}
     GROUP BY o.currency ORDER BY COUNT(*) DESC, o.currency`,
    [days],
  );
  return result.rows.map((row) => ({ currency: row.currency, orders: Number(row.orders), revenue: Number(row.revenue), aov: Number(row.aov) }));
}

async function topProducts(days: number | null, currency: string): Promise<OrderSummary["topSkus"]> {
  const result = await query<{ sku: string; name: string; units: string; revenue: string }>(
    `SELECT i.sku, i.name, SUM(i.quantity)::text AS units, ROUND(SUM(i.price * i.quantity * ${KEPT_SHARE}), 2)::text AS revenue
     FROM sales_order_item i
     INNER JOIN sales_order o ON o.id = i.sales_order_id
     WHERE ${IS_SALE} AND ${IN_RANGE} AND o.currency = $2
     GROUP BY i.sku, i.name
     ORDER BY SUM(i.quantity) DESC, i.sku
     LIMIT 8`,
    [days, currency],
  );
  return result.rows.map((row) => ({ sku: row.sku, name: row.name, units: Number(row.units), revenue: Number(row.revenue) }));
}

async function statusCounts(): Promise<{ byStatus: OrderSummary["byStatus"]; toFulfil: number }> {
  const result = await query<{ status: string; count: string; payable: string }>(
    `SELECT status, COUNT(*)::text AS count,
       COUNT(*) FILTER (WHERE ${READY_TO_PACK})::text AS payable
     FROM sales_order WHERE deleted_at IS NULL
     GROUP BY status ORDER BY COUNT(*) DESC`,
  );
  return {
    byStatus: result.rows.map((row) => ({ status: row.status, count: Number(row.count) })),
    toFulfil: Number(result.rows.find((row) => row.status === "pending")?.payable ?? 0),
  };
}

/** The five latest money problems. A payment kept on a cancelled order is listed for 30 days. */
async function paymentAlerts(): Promise<PaymentAlert[]> {
  const result = await query<{ order_number: string; kind: PaymentAlert["kind"]; amount: string; currency: string }>(
    `SELECT * FROM (
       (SELECT o.order_number, CASE WHEN o.payment_status = 'disputed' THEN 'disputed' ELSE 'cancelled_paid' END AS kind,
          (o.amount_paid - o.amount_refunded)::text AS amount, o.currency, o.updated_at
        FROM sales_order o
        WHERE o.deleted_at IS NULL
          AND (o.payment_status = 'disputed' OR (o.status = 'cancelled' AND o.amount_paid > o.amount_refunded))
          AND (o.payment_status = 'disputed' OR o.updated_at > now() - interval '30 days')
        ORDER BY o.updated_at DESC LIMIT 5)
       UNION ALL
       (SELECT o.order_number, 'wrong_amount', round(a.mismatch_received_minor / 100.0, 2)::text, a.currency, o.updated_at
        FROM payment_attempt a
        INNER JOIN sales_order o ON o.id = a.sales_order_id AND o.deleted_at IS NULL
        WHERE a.mismatch_received_minor IS NOT NULL
          AND a.mismatch_received_minor > (
            SELECT coalesce(sum(r.amount_minor), 0) FROM payment_refund r WHERE r.payment_attempt_id = a.id AND r.status = 'succeeded')
        ORDER BY o.updated_at DESC LIMIT 5)
     ) alerts ORDER BY updated_at DESC LIMIT 5`,
  );
  return result.rows.map((row) => ({ orderNumber: row.order_number, kind: row.kind, amount: Number(row.amount), currency: row.currency }));
}

/** Dashboard figures. `days` limits sales and top products; status counts and alerts are always current. */
export async function summarizeOrders(days: number | null, storeCurrency: string): Promise<OrderSummary> {
  const [totals, topSkus, counts, alerts] = await Promise.all([
    totalsByCurrency(days),
    topProducts(days, storeCurrency),
    statusCounts(),
    paymentAlerts(),
  ]);
  const main = totals.find((row) => row.currency === storeCurrency) ?? { currency: storeCurrency, orders: 0, revenue: 0, aov: 0 };
  return { ...main, otherCurrencies: totals.filter((row) => row !== main), ...counts, topSkus, paymentAlerts: alerts };
}
