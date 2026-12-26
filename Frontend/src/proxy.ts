import { type NextRequest, NextResponse } from "next/server";

import { DEFAULT_LOCALE } from "@/constants/site";

/**
 * Proxy responsibilities (kept deliberately small):
 * 1. Per-request CSP nonce + the security header set, defined once here.
 * 2. Locale routing: public URLs are unprefixed; they are rewritten to the single
 *    `[locale]` segment, and prefixed URLs are redirected to their unprefixed form so
 *    each page has exactly one URL.
 */

const isProduction = process.env.NODE_ENV === "production";

/** Paths served as-is (assets, media, health and BFF endpoints) — headers only, no locale rewrite. */
const PASSTHROUGH_PREFIXES = ["/_next", "/assets", "/fonts", "/media/", "/uploads/", "/healthz"];

const LOCALE_PREFIX = `/${DEFAULT_LOCALE}`;

function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    // Stripe.js (card payments) is injected by our nonce'd bundle ('strict-dynamic'); the host entry
    // covers browsers without 'strict-dynamic'. Stripe needs its frames and API (Payment Element).
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://js.stripe.com${isProduction ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.stripe.com",
    "media-src 'self' blob:",
    "font-src 'self'",
    "connect-src 'self' https://api.stripe.com",
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
    "worker-src 'self' blob:",
    // Same-origin framing is allowed for the admin storefront live preview; cross-origin stays blocked.
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

function securityHeaders(csp: string): ReadonlyArray<readonly [string, string]> {
  return [
    ["Content-Security-Policy", csp],
    ["X-Content-Type-Options", "nosniff"],
    ["X-Frame-Options", "SAMEORIGIN"],
    ["Referrer-Policy", "strict-origin-when-cross-origin"],
    ["Permissions-Policy", "camera=(), microphone=(), geolocation=()"],
    ...(isProduction
      ? ([["Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload"]] as const)
      : []),
  ];
}

function withSecurityHeaders(response: NextResponse, csp: string): NextResponse {
  for (const [name, value] of securityHeaders(csp)) {
    response.headers.set(name, value);
  }
  return response;
}

function isPassthrough(pathname: string): boolean {
  return PASSTHROUGH_PREFIXES.some((prefix) => pathname.startsWith(prefix)) || pathname.includes(".");
}

function hasLocalePrefix(pathname: string): boolean {
  return pathname === LOCALE_PREFIX || pathname.startsWith(`${LOCALE_PREFIX}/`);
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  // The account pages send signed-out visitors to sign-in and back to the page they asked for.
  requestHeaders.set("x-request-path", pathname);
  requestHeaders.set("x-request-search", request.nextUrl.search);

  if (isPassthrough(pathname)) {
    return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
  }

  // Prefixed `/en/...` stays as-is (canonical tags point at the unprefixed URL).
  // Do NOT 308 `/en` → `/` here: under `next start` in Docker the locale rewrite is
  // re-dispatched through this proxy; a strip-redirect creates ERR_TOO_MANY_REDIRECTS
  // (Next emits x-middleware-rewrite + location to the same path).
  if (hasLocalePrefix(pathname)) {
    return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
  }

  const url = request.nextUrl.clone();
  url.pathname = `${LOCALE_PREFIX}${pathname === "/" ? "" : pathname}`;
  // Keep rewrite on the same origin Next is listening on so it stays an internal rewrite.
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "0.0.0.0") {
    url.protocol = "http:";
    url.hostname = "localhost";
  }
  return withSecurityHeaders(NextResponse.rewrite(url, { request: { headers: requestHeaders } }), csp);
}

export const config = {
  // `/bff/*` handles uploads: keep it out of the proxy so request bodies are not buffered here.
  matcher: ["/((?!api/|bff/|_next/static|_next/image|favicon.ico).*)"],
};
