import { z } from "zod";

import { supportAdminApi } from "@/lib/api/support";
import { errorResponse, jsonResponse } from "@/lib/http/route-response";
import { supportFileResponse } from "@/lib/http/support-upload";

/** Any chat file, for signed-in support staff. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) {
    return jsonResponse({ error: "Not found" }, 404);
  }
  try {
    return supportFileResponse(await supportAdminApi.file(id.data), new URL(request.url).searchParams.has("download"));
  } catch (error) {
    return errorResponse(error, "admin.support.file");
  }
}
