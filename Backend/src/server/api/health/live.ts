import type { RouteDefinition } from "@/server/http/load-routes";

/** Liveness: the event loop answers. Never checks dependencies (a DB outage must not restart every instance). */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/health/live",
};

export async function handler() {
  return { status: "ok", uptimeSeconds: Math.round(process.uptime()) };
}
