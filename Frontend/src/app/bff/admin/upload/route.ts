import { z } from "zod";

import { ADMIN_ROLES, hasAnyPermission, type Permission } from "@/constants/roles";
import { uploadHeroVideo, uploadMedia } from "@/lib/api/uploads";
import { errorResponse, isSameOriginRequest, jsonResponse } from "@/lib/http/route-response";
import { readUpload } from "@/lib/http/upload-request";
import { getSessionUser } from "@/lib/session";

/**
 * Admin media upload (multipart). Replaces base64-through-Server-Action uploads so Server
 * Action bodies can stay at 1 MB. Query `?kind=media` (default, image/video, optional
 * form field `raw=1` to skip the studio cutout) or `?kind=hero-video` (homepage clip).
 */
const kindSchema = z.enum(["media", "hero-video"]).default("media");

const REQUIRED_PERMISSIONS: Readonly<Record<z.infer<typeof kindSchema>, readonly Permission[]>> = {
  media: ["MANAGE_PRODUCTS", "MANAGE_CMS"],
  "hero-video": ["MANAGE_CMS"],
};

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Cross-site uploads are not allowed." }, 403);
  }
  const kind = kindSchema.safeParse(new URL(request.url).searchParams.get("kind") ?? undefined);
  if (!kind.success) {
    return jsonResponse({ error: "Unknown upload kind." }, 400);
  }
  try {
    const user = await getSessionUser();
    if (!user || !ADMIN_ROLES.includes(user.role)) {
      return jsonResponse({ error: "Your session has ended. Please sign in again." }, 401);
    }
    if (!hasAnyPermission(user.role, REQUIRED_PERMISSIONS[kind.data])) {
      return jsonResponse({ error: "You do not have permission to upload this media." }, 403);
    }
    const upload = await readUpload(request, kind.data);
    if (upload instanceof Response) {
      return upload;
    }
    if (kind.data === "hero-video") {
      return jsonResponse(await uploadHeroVideo(upload.file, upload.mimeType));
    }
    const raw = upload.form.get("raw") === "1";
    return jsonResponse(await uploadMedia(upload.file, upload.mimeType, raw));
  } catch (error) {
    return errorResponse(error, `upload.admin.${kind.data}`);
  }
}
