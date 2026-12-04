import type { IncomingMessage, ServerResponse } from "node:http";

import { type Problem,PROBLEM_CONTENT_TYPE } from "@/server/http/problem";

export type RequestContext = {
  req: IncomingMessage;
  res: ServerResponse;
  method: string;
  path: string;
  url: URL;
  headers: IncomingHttpHeaders;
  rawBody: string;
  body: unknown;
  params: Record<string, string>;
  query: Record<string, string>;
  /** Verified client IP (see client-ip.ts). */
  ip: string;
  requestId: string;
  /** Same value as requestId; kept for existing callers. */
  correlationId: string;
  sessionToken?: string | undefined;
};

type IncomingHttpHeaders = IncomingMessage["headers"];

export function header(headers: IncomingHttpHeaders, name: string): string | undefined {
  const value = headers[name.toLowerCase()];
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rest] = part.split("=");
    if (!rawKey) {
      continue;
    }
    const raw = rest.join("=").trim();
    try {
      out[rawKey.trim()] = decodeURIComponent(raw);
    } catch {
      // A malformed cookie is ignored rather than failing the whole request.
      continue;
    }
  }
  return out;
}

export function applySecurityHeaders(res: ServerResponse): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
}

export function sendJson(res: ServerResponse, status: number, body: unknown, extraHeaders: Record<string, string> = {}): void {
  applySecurityHeaders(res);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.writeHead(status);
  res.end(JSON.stringify(body));
}

export function sendProblem(res: ServerResponse, problem: Problem): void {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  applySecurityHeaders(res);
  res.setHeader("Content-Type", PROBLEM_CONTENT_TYPE);
  res.setHeader("Cache-Control", "no-store");
  for (const [key, value] of Object.entries(problem.headers)) {
    res.setHeader(key, value);
  }
  res.writeHead(problem.status);
  res.end(JSON.stringify(problem.body));
}

export function setCookie(res: ServerResponse, name: string, value: string, maxAgeSeconds: number): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${name}=${encodeURIComponent(value)}; HttpOnly; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Strict${secure}`,
  );
}

export function clearCookie(res: ServerResponse, name: string): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${name}=; HttpOnly; Path=/; Max-Age=0; SameSite=Strict${secure}`);
}
