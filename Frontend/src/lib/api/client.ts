import "server-only";

import { cookies, headers } from "next/headers";
import type { z } from "zod";

import { buildForwardedCookieHeader, parseForwardedSetCookie, selectClientIp } from "@/lib/api/forwarding";
import { readApiResponse } from "@/lib/api/response";
import { AppError } from "@/lib/app-error";
import { createNonce, hmacSign, sha256Hex } from "@/lib/crypto";
import { getEnv } from "@/lib/env";
import { ERROR_CODES } from "@/types/api";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Project deadlines (rules §9): reads 5 s, writes 10 s. Only the upload route passes a longer one. */
export const READ_TIMEOUT_MS = 5_000;
export const WRITE_TIMEOUT_MS = 10_000;

export type ApiRequestOptions<T> = {
  readonly schema: z.ZodType<T>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly timeoutMs?: number;
};

type ForwardedContext = {
  readonly cookie: string | undefined;
  readonly clientIp: string | undefined;
};

function signedHeaders(method: Method, pathname: string, rawBody: string): Record<string, string> {
  const env = getEnv();
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = createNonce();
  return {
    "X-Timestamp": timestamp,
    "X-Nonce": nonce,
    "X-Signature": hmacSign({
      method,
      path: pathname,
      timestamp,
      nonce,
      bodyHash: sha256Hex(rawBody),
      secret: env.HMAC_SIGNING_SECRET,
    }),
    Origin: env.APP_URL,
  };
}

async function send(
  method: Method,
  route: string,
  options: Omit<ApiRequestOptions<unknown>, "schema">,
  forwarded: ForwardedContext | null,
): Promise<Response> {
  const env = getEnv();
  const queryIndex = route.indexOf("?");
  const routePath = queryIndex >= 0 ? route.slice(0, queryIndex) : route;
  const query = queryIndex >= 0 ? route.slice(queryIndex) : "";
  const pathname = `${env.API_PREFIX}${routePath}`;
  const rawBody = options.body === undefined || method === "GET" ? "" : JSON.stringify(options.body);
  const requestHeaders: Record<string, string> = {
    ...signedHeaders(method, pathname, rawBody),
    Accept: "application/json, application/problem+json",
    ...options.headers,
  };
  if (forwarded?.clientIp) {
    requestHeaders["X-Forwarded-For"] = forwarded.clientIp;
  }
  if (forwarded?.cookie) {
    requestHeaders.Cookie = forwarded.cookie;
  }
  if (rawBody) {
    requestHeaders["Content-Type"] = "application/json";
  }
  const timeoutMs = options.timeoutMs ?? (method === "GET" ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS);
  try {
    return await fetch(`${env.API_URL}${pathname}${query}`, {
      method,
      headers: requestHeaders,
      ...(rawBody ? { body: rawBody } : {}),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new AppError(`${method} ${routePath} exceeded ${timeoutMs} ms`, 504, ERROR_CODES.UPSTREAM_TIMEOUT);
    }
    const reason = error instanceof Error ? error.message : String(error);
    throw new AppError(`${method} ${routePath} failed: ${reason}`, 502, ERROR_CODES.UPSTREAM_INVALID);
  }
}

/**
 * Request-scoped call: forwards the allowlisted session cookie and the nginx-verified
 * client IP. Upstream `Set-Cookie` for the session is applied only for mutations, so
 * reads never rewrite cookies (and stay legal during Server Component render).
 */
export async function apiRequest<T>(method: Method, route: string, options: ApiRequestOptions<T>): Promise<T> {
  const [store, incoming] = await Promise.all([cookies(), headers()]);
  const response = await send(method, route, options, {
    cookie: buildForwardedCookieHeader(store.getAll()),
    clientIp: selectClientIp(incoming.get("x-real-ip")),
  });
  if (method !== "GET") {
    for (const line of response.headers.getSetCookie()) {
      const parsed = parseForwardedSetCookie(line);
      if (parsed) {
        store.set(parsed.name, parsed.value, {
          httpOnly: true,
          path: parsed.path,
          sameSite: "strict",
          secure: process.env.NODE_ENV === "production",
          ...(parsed.maxAge !== undefined ? { maxAge: parsed.maxAge } : {}),
        });
      }
    }
  }
  return readApiResponse(response, options.schema);
}

/**
 * Anonymous public read with no request context (no cookies, no client headers).
 * Safe to run inside `unstable_cache`; use only for data that is identical for every visitor.
 * A `body` turns it into a read-only POST (batch lookups such as `/products/by-skus`).
 */
export async function publicApiRead<T>(route: string, schema: z.ZodType<T>, body?: unknown): Promise<T> {
  const method: Method = body === undefined ? "GET" : "POST";
  const response = await send(method, route, body === undefined ? {} : { body, timeoutMs: READ_TIMEOUT_MS }, null);
  return readApiResponse(response, schema);
}
