import { supportApi } from "@/lib/api/support";
import { errorResponse, isSameOriginRequest, jsonResponse } from "@/lib/http/route-response";
import { readSupportUpload } from "@/lib/http/support-upload";
import { readSupportToken, writeSupportToken } from "@/lib/support-cookie";

/** Customer chat file. Starts a chat (and sets the cookie) when this is the first thing sent. */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Cross-site uploads are not allowed." }, 403);
  }
  const upload = await readSupportUpload(request);
  if (upload instanceof Response) {
    return upload;
  }
  try {
    const result = await supportApi.upload(await readSupportToken(), upload);
    await writeSupportToken(result.visitorToken);
    return jsonResponse({ attachment: result.attachment }, 201);
  } catch (error) {
    return errorResponse(error, "support.upload");
  }
}
