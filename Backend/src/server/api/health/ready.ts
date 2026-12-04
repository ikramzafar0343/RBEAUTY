import type { RouteDefinition } from "@/server/http/load-routes";
import { assertReady } from "@/server/observability/readiness";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/health/ready",
};

export async function handler() {
  return assertReady();
}
