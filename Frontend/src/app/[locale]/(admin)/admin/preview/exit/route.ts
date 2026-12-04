import { draftMode } from "next/headers";

import { isSameOriginRequest, jsonResponse } from "@/lib/http/route-response";

/** POST /admin/preview/exit — leave Draft Mode (sent when the Online Store editor closes). */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Cross-site requests are not allowed." }, 403);
  }
  const draft = await draftMode();
  draft.disable();
  return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}
