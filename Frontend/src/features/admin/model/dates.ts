import { PROMO_TIME_ZONE } from "@/constants/promo";

/**
 * The shop's day (US Eastern), whatever the server or browser zone, and the same as for promo codes:
 * admin dates, order date filters, exports and the greeting all read this constant.
 */
export const STORE_TIME_ZONE = PROMO_TIME_ZONE;

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: STORE_TIME_ZONE,
});

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: STORE_TIME_ZONE,
});

function parse(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** `3 Dec 2026` */
export function formatAdminDate(iso: string): string {
  const date = parse(iso);
  return date ? dateFormat.format(date) : "";
}

/** `3 Dec, 21:32` */
export function formatAdminDateTime(iso: string): string {
  const date = parse(iso);
  return date ? dateTimeFormat.format(date) : "";
}

const dayFormat = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: STORE_TIME_ZONE });

/** `2026-12-03`: the calendar day in store time, for exports. */
export function storeDay(iso: string): string {
  const date = parse(iso);
  return date ? dayFormat.format(date) : "";
}

/** Hour of day (0–23) in store time. */
export function storeHour(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: STORE_TIME_ZONE }).format(now),
  );
}
