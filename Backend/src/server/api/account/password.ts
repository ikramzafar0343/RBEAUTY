import { sessionCookieName } from "@/constants/cookies";
import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { parseSchema } from "@/lib/parse-schema";
import { changePasswordSchema } from "@/schemas/auth";
import type { RouteDefinition } from "@/server/http/load-routes";
import { type RequestContext, setCookie } from "@/server/http/respond";
import { authService } from "@/server/services/auth/auth.service";

export const definition: RouteDefinition = {
  method: "PATCH",
  path: "/account/password",
};

/** Every existing session is revoked; the caller continues on a freshly issued one. */
export async function handler(ctx: RequestContext) {
  const user = await authService.getUserFromSession(ctx.sessionToken);
  if (!user) {
    throw AppError.unauthenticated();
  }
  const body = parseSchema(changePasswordSchema, ctx.body);
  const sessionToken = await authService.changePassword(user.id, body);
  setCookie(ctx.res, sessionCookieName, sessionToken, getEnv().SESSION_TTL_SECONDS);
  return { ok: true };
}
