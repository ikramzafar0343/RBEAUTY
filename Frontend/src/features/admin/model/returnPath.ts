const BASE = "https://admin.invalid";
const MAX_LENGTH = 500;

/**
 * `value` when it is a page inside this admin (relative path, optional query), else null. Used for
 * "back to where you were" links, so it must never yield another site or the login page itself.
 */
export function safeAdminPath(value: string | null | undefined): string | null {
  if (!value || value.length > MAX_LENGTH || !value.startsWith("/admin") || /[\\\s]/.test(value)) {
    return null;
  }
  const url = URL.parse(value, BASE);
  if (!url || url.origin !== BASE || !/^\/admin(\/|$)/.test(url.pathname) || /^\/admin\/login(\/|$)/.test(url.pathname)) {
    return null;
  }
  url.searchParams.delete("_rsc");
  return `${url.pathname}${url.search}`;
}

/** Sign-in address that returns to `path` afterwards. */
export function adminLoginHref(path: string | null): string {
  return path && path !== "/admin" ? `/admin/login?next=${encodeURIComponent(path)}` : "/admin/login";
}

/** Detail link that remembers the list's filters (`query` is the list URL's query string). */
export function withListQuery(href: string, query: string): string {
  return query ? `${href}?list=${encodeURIComponent(query)}` : href;
}

/** The list a detail page was opened from, with its filters; plain `base` when there are none. */
export function listHref(base: string, listParam: string | undefined): string {
  return listParam ? (safeAdminPath(`${base}?${listParam}`) ?? base) : base;
}
