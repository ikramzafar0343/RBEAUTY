import { AppError } from "@/lib/app-error";
import { parseSchema } from "@/lib/parse-schema";
import { saveAddressSchema } from "@/schemas/address";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { addressService } from "@/server/services/address/address.service";
import { authService } from "@/server/services/auth/auth.service";

export const definition: RouteDefinition = {
  method: "POST",
  path: "/account/addresses",
};

export async function handler(ctx: RequestContext) {
  const user = await authService.getUserFromSession(ctx.sessionToken);
  if (!user) {
    throw AppError.unauthenticated();
  }
  return addressService.save(user.id, parseSchema(saveAddressSchema, ctx.body));
}
