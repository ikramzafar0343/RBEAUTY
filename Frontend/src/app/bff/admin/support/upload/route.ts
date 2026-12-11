import { z } from "zod";

import { supportAdminApi } from "@/lib/api/support";
import { errorResponse, isSameOriginRequest, jsonResponse } from "@/lib/http/route-response";
import { readSupportUpload } from "@/lib/http/support-upload";

/** Staff chat file for one conversation (`?id=`). */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Cross-site uploads are not allowed." }, 403);
  }
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) {
    return jsonResponse({ error: "Choose a conversation first." }, 400);
  }
  const upload = await readSupportUpload(request);
  if (upload instanceof Response) {
    return upload;
  }
  try {
    return jsonResponse(await supportAdminApi.upload(id.data, upload), 201);
  } catch (error) {
    return errorResponse(error, "admin.support.upload");
  }
}
