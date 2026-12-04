import { getEnv } from "@/lib/env";

const HEALTH_TIMEOUT_MS = 2_000;

/**
 * Liveness + dependency check for the frontend container (team contract #7):
 * 200 only when the backend health endpoint answers OK within 2 s, otherwise 503.
 */
export async function GET(): Promise<Response> {
  const env = getEnv();
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  try {
    const upstream = await fetch(`${env.API_URL}${env.API_PREFIX}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (upstream.ok) {
      return Response.json({ status: "ok" }, { status: 200, headers });
    }
    return Response.json({ status: "unavailable", reason: `backend status ${upstream.status}` }, { status: 503, headers });
  } catch (error) {
    const reason = error instanceof Error && error.name === "TimeoutError" ? "backend timeout" : "backend unreachable";
    return Response.json({ status: "unavailable", reason }, { status: 503, headers });
  }
}
