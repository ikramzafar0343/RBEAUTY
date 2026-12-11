import { z } from "zod";

import { supportApi } from "@/lib/api/support";
import { errorResponse, jsonResponse } from "@/lib/http/route-response";
import { supportFileResponse } from "@/lib/http/support-upload";
import { readSupportToken } from "@/lib/support-cookie";

/** A chat file, only for the browser that owns the chat. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) {
    return jsonResponse({ error: "Not found" }, 404);
  }
  try {
    const file = await supportApi.file(await readSupportToken(), id.data);
    return supportFileResponse(file, new URL(request.url).searchParams.has("download"));
  } catch (error) {
    return errorResponse(error, "support.file");
  }
}
