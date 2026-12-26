import { ORDER_STATUS, type OrderStatus, PAYMENT_STATUS, type PaymentStatus } from "@/constants/order-status";
import { STORE_TIME_ZONE } from "@/features/admin/model/dates";
import { firstParam, type RawSearchParam } from "@/features/admin/model/searchParams";
import { searchText } from "@/schemas/common";

/** Order list filters as they appear in the admin URL. */
export type OrderFilters = {
  status: OrderStatus | undefined;
  q: string;
  payment: PaymentStatus | undefined;
  from: string | undefined;
  to: string | undefined;
};

const MAX_SEARCH = 100;

function dayParam(value: RawSearchParam): string | undefined {
  const day = firstParam(value) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return undefined;
  }
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day) ? day : undefined;
}

/** Unknown or malformed values are ignored, so an edited URL never breaks the page. */
export function parseOrderFilters(params: Readonly<Record<string, RawSearchParam>>): OrderFilters {
  return {
    status: Object.values(ORDER_STATUS).find((value) => value === firstParam(params.status)),
    q: searchText(firstParam(params.q) ?? "", MAX_SEARCH),
    payment: Object.values(PAYMENT_STATUS).find((value) => value === firstParam(params.payment)),
    from: dayParam(params.from),
    to: dayParam(params.to),
  };
}

export function hasExtraFilters(filters: OrderFilters): boolean {
  return Boolean(filters.q || filters.payment || filters.from || filters.to);
}

/** The API's names for the same filters. */
export function toApiFilters(filters: OrderFilters) {
  return {
    status: filters.status,
    search: filters.q || undefined,
    paymentStatus: filters.payment,
    from: filters.from,
    to: filters.to,
    timeZone: STORE_TIME_ZONE,
  };
}
