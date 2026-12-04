import type { IncomingMessage, ServerResponse } from "node:http";

import { timingSafeHexEqual } from "@/lib/crypto";
import { getEnv } from "@/lib/env";
import { isTrustedProxy, normalizeIp } from "@/server/http/client-ip";
import { renderMetrics } from "@/server/observability/metrics";

/**
 * GET /metrics (Prometheus text). Never proxied by nginx. With METRICS_TOKEN set it needs
 * `Authorization: Bearer <token>`; without one only loopback/private-network peers (the
 * scraper on the docker network or the host) are answered.
 */
export async function serveMetrics(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const token = getEnv().METRICS_TOKEN;
  const authorization = req.headers.authorization ?? "";
  const allowed = token
    ? authorization.startsWith("Bearer ") && timingSafeHexEqual(authorization.slice(7), token)
    : isTrustedProxy(normalizeIp(req.socket.remoteAddress));
  if (!allowed) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" });
    res.end("Not found");
    return;
  }
  if (req.method !== "GET") {
    res.writeHead(405, { Allow: "GET" });
    res.end();
    return;
  }
  const metrics = await renderMetrics();
  res.writeHead(200, { "Content-Type": metrics.contentType, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(metrics.body);
}
