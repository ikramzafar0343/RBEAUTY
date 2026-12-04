import { uploadCustomLogo } from "@/lib/api/uploads";
import { errorResponse, isSameOriginRequest, jsonResponse } from "@/lib/http/route-response";
import { readUpload } from "@/lib/http/upload-request";

/** Shopper logo for custom-size orders (image only, 2 MB). Backend applies its own auth/rate limits. */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Cross-site uploads are not allowed." }, 403);
  }
  try {
    const upload = await readUpload(request, "custom-logo");
    if (upload instanceof Response) {
      return upload;
    }
    return jsonResponse(await uploadCustomLogo(upload.file, upload.mimeType));
  } catch (error) {
    return errorResponse(error, "upload.customLogo");
  }
}
