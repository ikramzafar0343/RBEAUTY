import { supportTokenSchema } from "@/schemas/support";
import type { RequestContext } from "@/server/http/respond";

/** The BFF keeps the chat token in an httpOnly cookie and forwards it in this header. */
export function visitorFrom(ctx: RequestContext): { token: string | undefined } {
  const raw = ctx.headers["x-support-token"];
  const parsed = supportTokenSchema.safeParse(Array.isArray(raw) ? raw[0] : raw);
  return { token: parsed.success ? parsed.data : undefined };
}
