import { AppError } from "@/lib/app-error";
import { databaseHealth } from "@/server/database/pool";
import { ERROR_CODES } from "@/types/api";

let draining = false;

/** Called by the shutdown sequence: readiness turns 503 so load balancers stop routing here. */
export function markDraining(): void {
  draining = true;
}

export function isDraining(): boolean {
  return draining;
}

/**
 * Readiness: this instance can serve traffic (database reachable, not shutting down).
 * Throws 503 otherwise so probes and the frontend /healthz see an honest failure.
 */
export async function assertReady(): Promise<{ status: "ok"; database: { status: "connected" } }> {
  if (draining) {
    throw new AppError("Shutting down", 503, ERROR_CODES.SERVICE_UNAVAILABLE, [], 5);
  }
  const database = await databaseHealth();
  if (database.status !== "connected") {
    throw new AppError("Database unavailable", 503, ERROR_CODES.SERVICE_UNAVAILABLE, [], 5);
  }
  return { status: "ok", database: { status: "connected" } };
}
