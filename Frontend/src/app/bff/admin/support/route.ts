import { z } from "zod";

import { supportAdminApi } from "@/lib/api/support";
import { errorResponse, jsonResponse } from "@/lib/http/route-response";
import { searchText } from "@/schemas/common";

const querySchema = z.object({
  id: z.uuid().optional(),
  after: z.uuid().optional(),
  tab: z.enum(["waiting", "mine", "open", "assistant", "resolved"]).default("open"),
  search: z.string().transform((value) => searchText(value, 120)).default(""),
  unread: z.literal("1").optional(),
});

/** Admin inbox polling: badge counts, the list, or one conversation. The backend checks MANAGE_SUPPORT. */
export async function GET(request: Request): Promise<Response> {
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) {
    return jsonResponse({ error: "Invalid request" }, 400);
  }
  const query = parsed.data;
  try {
    if (query.unread) {
      return jsonResponse(await supportAdminApi.unread());
    }
    if (query.id) {
      return jsonResponse(await supportAdminApi.get(query.id, query.after));
    }
    return jsonResponse(await supportAdminApi.list(query.tab, query.search));
  } catch (error) {
    return errorResponse(error, "admin.support.poll");
  }
}
