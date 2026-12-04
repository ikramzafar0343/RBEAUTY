import type { RouteDefinition } from "@/server/http/load-routes";
import { assertReady } from "@/server/observability/readiness";

/** Kept for existing probes and the frontend /healthz contract; same semantics as /health/ready. */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/health",
};

export async function handler() {
  return assertReady();
}
