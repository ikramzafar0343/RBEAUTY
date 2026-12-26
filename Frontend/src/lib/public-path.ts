import { DEFAULT_LOCALE } from "@/constants/site";

const LOCALE_PREFIX = `/${DEFAULT_LOCALE}`;

/** `/en/admin/orders` → `/admin/orders`; unprefixed paths are returned as they are. */
export function toPublicPath(pathname: string): string {
  if (pathname === LOCALE_PREFIX) {
    return "/";
  }
  return pathname.startsWith(`${LOCALE_PREFIX}/`) ? pathname.slice(LOCALE_PREFIX.length) : pathname;
}
