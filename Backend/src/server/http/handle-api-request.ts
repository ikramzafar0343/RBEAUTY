import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { performance } from "node:perf_hooks";

import { sessionCookieName } from "@/constants/cookies";
import { AppError } from "@/lib/app-error";
import { corsOrigins, getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { runWithRequestScope } from "@/lib/request-context";
import { assertSignatureEnvelope, type SignatureHeaders, verifySignature } from "@/server/auth/hmac";
import { clientIp } from "@/server/http/client-ip";
import { type CompiledRoute, compileRoutes, DEFAULT_MAX_BODY_BYTES, matchRoute } from "@/server/http/load-routes";
import { serveMetrics } from "@/server/http/metrics-endpoint";
import { toProblem } from "@/server/http/problem";
import { parseJsonBody, readBody } from "@/server/http/request-body";
import { header, parseCookies, type RequestContext, sendJson, sendProblem } from "@/server/http/respond";
import { HttpResult } from "@/server/http/result";
import { ROUTES } from "@/server/http/routes";
import { tryServeUpload } from "@/server/http/serve-upload";
import { assertAllowedOrigin } from "@/server/middleware/origin";
import { enforceRateLimit } from "@/server/middleware/rate-limit";
import { observeHttpRequest, recordCheckoutFailure } from "@/server/observability/metrics";
import { receiveStripeWebhook } from "@/server/services/payments/stripe-webhook.service";
import { ERROR_CODES } from "@/types/api";

const compiledRoutes: readonly CompiledRoute[] = compileRoutes(ROUTES);
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;
/** Stripe → API (nginx forwards only this path). Signed by Stripe, not by the BFF. */
const STRIPE_WEBHOOK_PATH = "/webhooks/stripe";
const STRIPE_WEBHOOK_MAX_BYTES = 1024 * 1024;

type RequestOutcome = { route: string; code: string | undefined; checkout: boolean };

export function registeredRoutes(): readonly CompiledRoute[] {
  return compiledRoutes;
}

/**
 * Pipeline (audit #6): CORS → route match → signature envelope (headers + timestamp) →
 * per-IP rate limits → origin check → body read with the route's cap → HMAC + nonce →
 * JSON parse → handler. Nothing expensive happens before the cheap checks pass.
 */
export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const started = performance.now();
  const incomingId = header(req.headers, "x-request-id");
  const requestId = incomingId && REQUEST_ID_PATTERN.test(incomingId) ? incomingId : randomUUID();
  res.setHeader("X-Request-Id", requestId);
  const outcome: RequestOutcome = { route: "unmatched", code: undefined, checkout: false };
  res.once("close", () => finishRequest(req, res, outcome, requestId, started));

  await runWithRequestScope({ requestId }, async () => {
    try {
      await dispatch(req, res, requestId, outcome);
    } catch (error) {
      outcome.code = error instanceof AppError ? error.code : ERROR_CODES.INTERNAL;
      const status = error instanceof AppError ? error.statusCode : 500;
      if (status >= 500) {
        logger.error({ err: error, route: outcome.route }, "API request failed");
      } else {
        logger.info({ code: outcome.code, status, route: outcome.route }, "API request rejected");
      }
      sendProblem(res, toProblem(error, requestId, outcome.route));
    }
  });
}

function applyCors(req: IncomingMessage, res: ServerResponse): void {
  const origin = header(req.headers, "origin");
  if (origin && corsOrigins().includes(origin.replace(/\/$/, ""))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Timestamp, X-Nonce, X-Signature, Idempotency-Key");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  }
}

async function dispatch(req: IncomingMessage, res: ServerResponse, requestId: string, outcome: RequestOutcome): Promise<void> {
  const env = getEnv();
  applyCors(req, res);
  const method = req.method ?? "GET";
  if (method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url ?? "/", "http://api.internal");
  if (url.pathname === "/metrics") {
    outcome.route = "/metrics";
    await serveMetrics(req, res);
    return;
  }
  if (url.pathname === STRIPE_WEBHOOK_PATH) {
    outcome.route = STRIPE_WEBHOOK_PATH;
    if (method !== "POST") {
      res.setHeader("Allow", "POST");
      throw new AppError("Method not allowed", 405, ERROR_CODES.METHOD_NOT_ALLOWED);
    }
    const rawBody = await readBody(req, STRIPE_WEBHOOK_MAX_BYTES);
    sendJson(res, 200, await receiveStripeWebhook(rawBody, header(req.headers, "stripe-signature")));
    return;
  }
  if (url.pathname.startsWith("/uploads/")) {
    outcome.route = "/uploads/:file";
    await tryServeUpload(req, res, url.pathname);
    return;
  }
  if (!url.pathname.startsWith(env.API_PREFIX)) {
    throw AppError.notFound("Not found");
  }
  const apiPath = url.pathname.slice(env.API_PREFIX.length) || "/";
  const match = matchRoute(compiledRoutes, method, apiPath);
  if (match.kind === "not-found") {
    throw AppError.notFound("Route not found");
  }
  if (match.kind === "method-not-allowed") {
    res.setHeader("Allow", match.allow.join(", "));
    throw new AppError("Method not allowed", 405, ERROR_CODES.METHOD_NOT_ALLOWED);
  }
  const { route, params } = match;
  outcome.route = route.path;
  outcome.checkout = route.options.checkoutMetric === true;

  const ip = clientIp(req.socket.remoteAddress, header(req.headers, "x-forwarded-for"));
  const signed = route.options.auth !== "public";
  const envelope = signed ? await signatureEnvelopeOrThrottle(req, ip) : null;
  await enforceRateLimit(signed ? "signed" : "health", ip);
  if (route.options.rateLimit && route.options.rateLimit !== "health") {
    await enforceRateLimit(route.options.rateLimit, ip);
  }
  assertAllowedOrigin(header(req.headers, "origin"), header(req.headers, "referer"), MUTATING.has(method));

  const rawBody = method === "GET" || method === "HEAD" ? await readBody(req, 0) : await readBody(req, route.options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES);
  if (envelope) {
    try {
      await verifySignature({ method, path: url.pathname, headers: envelope, rawBody });
    } catch (error) {
      await enforceRateLimit("unsigned", ip);
      throw error;
    }
  }

  const ctx: RequestContext = {
    req,
    res,
    method,
    path: apiPath,
    url,
    headers: req.headers,
    rawBody,
    body: parseJsonBody(rawBody, header(req.headers, "content-type")),
    params,
    query: Object.fromEntries(url.searchParams),
    ip,
    requestId,
    correlationId: requestId,
    sessionToken: parseCookies(header(req.headers, "cookie"))[sessionCookieName],
  };
  const result = await route.handler(ctx);
  respondWith(res, route, result);
}

async function signatureEnvelopeOrThrottle(req: IncomingMessage, ip: string): Promise<SignatureHeaders> {
  try {
    return assertSignatureEnvelope({
      timestampHeader: header(req.headers, "x-timestamp"),
      nonceHeader: header(req.headers, "x-nonce"),
      signatureHeader: header(req.headers, "x-signature"),
    });
  } catch (error) {
    await enforceRateLimit("unsigned", ip);
    throw error;
  }
}

function respondWith(res: ServerResponse, route: CompiledRoute, result: unknown): void {
  const headers: Record<string, string> = route.options.cacheControl ? { "Cache-Control": route.options.cacheControl } : {};
  if (result instanceof HttpResult) {
    sendJson(res, result.status, { data: result.data as unknown }, { ...headers, ...result.headers });
    return;
  }
  if (result === undefined) {
    res.writeHead(204);
    res.end();
    return;
  }
  sendJson(res, route.options.successStatus ?? 200, { data: result }, headers);
}

function finishRequest(req: IncomingMessage, res: ServerResponse, outcome: RequestOutcome, requestId: string, started: number): void {
  const seconds = (performance.now() - started) / 1000;
  const status = res.writableFinished ? res.statusCode : 499;
  const method = req.method ?? "GET";
  observeHttpRequest({ method, route: outcome.route, status, seconds });
  if (outcome.checkout && status >= 400) {
    recordCheckoutFailure("request", outcome.code ?? ERROR_CODES.INTERNAL);
  }
  const entry = { requestId, method, route: outcome.route, status, ms: Math.round(seconds * 1000) };
  if (outcome.route.startsWith("/health") || outcome.route === "/metrics") {
    logger.debug(entry, "request");
  } else {
    logger.info(entry, "request");
  }
}
