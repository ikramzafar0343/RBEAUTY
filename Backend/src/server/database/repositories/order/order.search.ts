import { containsPattern } from "@/server/database/like-pattern";
import { query } from "@/server/database/query";

export type OrderFilters = {
  search?: string | undefined;
  status?: string | undefined;
  paymentStatus?: string | undefined;
  /** Inclusive calendar days (YYYY-MM-DD) in `timeZone`. */
  from?: string | undefined;
  to?: string | undefined;
  timeZone?: string | undefined;
};

export type OrderExportRow = {
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  customer: string;
  email: string;
  phone: string;
  address: string;
  address2: string;
  city: string;
  state: string;
  postalCode: string;
  items: string;
  subtotal: string;
  discount: string;
  shipping: string;
  tax: string;
  total: string;
  amountPaid: string;
  amountRefunded: string;
  currency: string;
  trackingNumber: string;
};

/** Same expression as sales_order_phone_digits_trgm_idx (migration 0038). */
const phoneDigits = "regexp_replace(phone, '\\D', '', 'g')";
const PHONE_TERM = /^[\d\s()+.-]+$/;
const MIN_PHONE_DIGITS = 3;

/** Digits to look for in phone numbers, without the +1 that stored numbers may lack; null when not a phone. */
export function phoneSearchDigits(term: string): string | null {
  const digits = term.replace(/\D/g, "");
  if (!PHONE_TERM.test(term) || digits.length < MIN_PHONE_DIGITS) {
    return null;
  }
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}

/** Appends the admin list filters to `where`/`values` (every user value is a bind parameter). */
export function addOrderFilters(filters: OrderFilters, where: string[], values: unknown[]): void {
  const bind = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };
  if (filters.status && filters.status !== "all") {
    where.push(`status = ${bind(filters.status)}`);
  }
  if (filters.paymentStatus) {
    where.push(`payment_status = ${bind(filters.paymentStatus)}`);
  }
  const timeZone = filters.timeZone ?? "UTC";
  if (filters.from) {
    where.push(`created_at >= (${bind(filters.from)}::date)::timestamp AT TIME ZONE ${bind(timeZone)}`);
  }
  if (filters.to) {
    where.push(`created_at < (${bind(filters.to)}::date + 1)::timestamp AT TIME ZONE ${bind(timeZone)}`);
  }
  const term = filters.search?.trim().replace(/^#/, "");
  if (term) {
    const pattern = bind(containsPattern(term));
    const matches = ["order_number", "customer", "email"].map((column) => `${column} ILIKE ${pattern}`);
    const digits = phoneSearchDigits(term);
    if (digits) {
      matches.push(`${phoneDigits} LIKE ${bind(`%${digits}%`)}`);
    }
    where.push(`(${matches.join(" OR ")})`);
  }
}

/** Newest first, one flat row per order with its items as text. */
export async function findOrdersForExport(filters: OrderFilters, limit: number): Promise<OrderExportRow[]> {
  const where = ["deleted_at IS NULL"];
  const values: unknown[] = [];
  addOrderFilters(filters, where, values);
  values.push(limit);
  const result = await query<OrderExportRow>(
    `WITH matched AS (
       SELECT * FROM sales_order WHERE ${where.join(" AND ")}
       ORDER BY created_at DESC, id DESC LIMIT $${values.length}
     )
     SELECT o.order_number AS "orderNumber", to_char(o.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "createdAt",
            o.status, o.payment_method AS "paymentMethod", o.payment_status AS "paymentStatus",
            o.customer, o.email, o.phone, o.shipping_address AS address, COALESCE(o.shipping_address2, '') AS address2,
            o.shipping_city AS city, COALESCE(o.shipping_state, '') AS state,
            o.shipping_postal_code AS "postalCode",
            COALESCE((SELECT string_agg(i.quantity || ' x ' || i.name || ' (' || concat_ws(', ', NULLIF(i.size, ''), NULLIF(i.color, ''), i.sku) || ')', '; ' ORDER BY i.created_at, i.id)
                      FROM sales_order_item i WHERE i.sales_order_id = o.id), '') AS items,
            o.subtotal::text, o.discount_amount::text AS discount, o.shipping_fee::text AS shipping,
            o.tax_amount::text AS tax, o.total::text, o.amount_paid::text AS "amountPaid",
            o.amount_refunded::text AS "amountRefunded", o.currency, COALESCE(o.tracking_number, '') AS "trackingNumber"
     FROM matched o
     ORDER BY o.created_at DESC, o.id DESC`,
    values,
  );
  return result.rows;
}
