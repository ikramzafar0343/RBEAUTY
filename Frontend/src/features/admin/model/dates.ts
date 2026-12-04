/** The shop runs on Pakistan time; admin dates use it regardless of the server or browser zone. */
export const STORE_TIME_ZONE = "Asia/Karachi";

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

/** Hour of day (0–23) in store time. */
export function storeHour(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: STORE_TIME_ZONE }).format(now),
  );
}
