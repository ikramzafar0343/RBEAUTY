import { sessionCookieName } from "@/constants/cookies";
import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { parseSchema } from "@/lib/parse-schema";
import { updateProfileSchema } from "@/schemas/auth";
import type { RouteDefinition } from "@/server/http/load-routes";
import { type RequestContext, setCookie } from "@/server/http/respond";
import { accountKey, enforceRateLimit } from "@/server/middleware/rate-limit";
import { authService } from "@/server/services/auth/auth.service";

export const definition: RouteDefinition = {
  method: "PATCH",
  path: "/account/profile",
};

export async function handler(ctx: RequestContext) {
  const user = await authService.getUserFromSession(ctx.sessionToken);
  if (!user) {
    throw AppError.unauthenticated();
  }
  const body = parseSchema(updateProfileSchema, ctx.body);
  if (body.currentPassword) {
    // Same per-account budget as sign-in, so this form cannot be used to guess the password.
    await enforceRateLimit("loginAccount", accountKey(user.email));
  }
  const result = await authService.updateProfile(user.id, body);
  if (result.sessionToken) {
    setCookie(ctx.res, sessionCookieName, result.sessionToken, getEnv().SESSION_TTL_SECONDS);
  }
  return { user: result.user };
}
