import { draftMode } from "next/headers";

import { ADMIN_ROLES, hasPermission } from "@/constants/roles";
import { isSameOriginRequest, jsonResponse } from "@/lib/http/route-response";
import { getSessionUser } from "@/lib/session";

/**
 * POST /admin/preview — turn on Draft Mode for this browser so the storefront renders the
 * unpublished Online Store draft (the editor's live preview iframe and "Preview" tab).
 * Admin session with MANAGE_CMS required; `getStorefront()` re-checks the session per request.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Cross-site requests are not allowed." }, 403);
  }
  const user = await getSessionUser();
  if (!user || !ADMIN_ROLES.includes(user.role)) {
    return jsonResponse({ error: "Your session has ended. Please sign in again." }, 401);
  }
  if (!hasPermission(user.role, "MANAGE_CMS")) {
    return jsonResponse({ error: "You do not have permission to preview the online store." }, 403);
  }
  const draft = await draftMode();
  draft.enable();
  return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}
