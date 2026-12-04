import { isIP } from "node:net";

import { sessionCookieName } from "@/constants/cookies";

/** Only cookies the backend actually reads are forwarded; everything else stays in the browser ↔ Next hop. */
export const FORWARDED_COOKIE_NAMES: readonly string[] = [sessionCookieName];

const COOKIE_VALUE_SAFE = /^[\w!#$%&'.*+\-^`|~]+$/;

/**
 * Client IP to forward as `X-Forwarded-For` (team contract #1).
 * nginx sets `X-Real-IP $remote_addr`; that is the only value trusted. Any client-supplied
 * `X-Forwarded-For` is ignored. Non-IP values are dropped rather than forwarded.
 */
export function selectClientIp(realIpHeader: string | null | undefined): string | undefined {
  const candidate = realIpHeader?.trim();
  if (!candidate || isIP(candidate) === 0) {
    return undefined;
  }
  return candidate;
}

/** Build the upstream `Cookie` header from the allowlisted cookies only. */
export function buildForwardedCookieHeader(
  cookies: ReadonlyArray<{ readonly name: string; readonly value: string }>,
  allowed: readonly string[] = FORWARDED_COOKIE_NAMES,
): string | undefined {
  const parts = cookies
    .filter((cookie) => allowed.includes(cookie.name) && cookie.value.length > 0)
    .map((cookie) => {
      const value = COOKIE_VALUE_SAFE.test(cookie.value) ? cookie.value : encodeURIComponent(cookie.value);
      return `${cookie.name}=${value}`;
    });
  return parts.length > 0 ? parts.join("; ") : undefined;
}

export type ParsedSetCookie = {
  readonly name: string;
  readonly value: string;
  readonly path: string;
  readonly maxAge: number | undefined;
};

/** Parse one upstream `Set-Cookie` line; returns null for cookies outside the allowlist or malformed lines. */
export function parseForwardedSetCookie(
  line: string,
  allowed: readonly string[] = FORWARDED_COOKIE_NAMES,
): ParsedSetCookie | null {
  const [pair, ...attributes] = line.split(";");
  const separator = pair?.indexOf("=") ?? -1;
  if (!pair || separator < 1) {
    return null;
  }
  const name = pair.slice(0, separator).trim();
  if (!allowed.includes(name)) {
    return null;
  }
  let value: string;
  try {
    value = decodeURIComponent(pair.slice(separator + 1).trim());
  } catch {
    return null;
  }
  const flags = new Map(
    attributes.map((part) => {
      const [key, ...rest] = part.trim().split("=");
      return [key?.toLowerCase() ?? "", rest.join("=")] as const;
    }),
  );
  const rawMaxAge = flags.get("max-age");
  const maxAge = rawMaxAge === undefined ? undefined : Number(rawMaxAge);
  return {
    name,
    value,
    path: flags.get("path") || "/",
    maxAge: maxAge !== undefined && Number.isFinite(maxAge) ? maxAge : undefined,
  };
}
