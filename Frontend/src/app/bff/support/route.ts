import { z } from "zod";

import { supportApi } from "@/lib/api/support";
import { errorResponse, isSameOriginRequest, jsonResponse } from "@/lib/http/route-response";
import { readSupportToken, writeSupportToken } from "@/lib/support-cookie";

const cursor = z.uuid().optional();

/** Chat widget poll: config always, conversation only when this browser has a chat cookie. */
export async function GET(request: Request): Promise<Response> {
  const after = cursor.safeParse(new URL(request.url).searchParams.get("after") ?? undefined);
  try {
    const token = await readSupportToken();
    const [config, state] = await Promise.all([
      supportApi.config(),
      token ? supportApi.poll(token, after.success ? after.data : undefined) : Promise.resolve(null),
    ]);
    return jsonResponse({ config, conversation: state?.conversation ?? null, messages: state?.messages ?? [] });
  } catch (error) {
    return errorResponse(error, "support.poll");
  }
}

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), clientMessageId: z.uuid(), body: z.string().max(4000), attachmentIds: z.array(z.uuid()).max(5), after: cursor }),
  z.object({ action: z.literal("handoff"), after: cursor }),
  z.object({ action: z.literal("end"), after: cursor }),
  z.object({ action: z.literal("solved"), solved: z.boolean(), after: cursor }),
  z.object({ action: z.literal("contact"), name: z.string().max(120), email: z.string().max(254), phone: z.string().max(32) }),
  z.object({ action: z.literal("rating"), rating: z.enum(["good", "bad"]), comment: z.string().max(1000) }),
  z.object({ action: z.literal("read") }),
]);

/** Chat actions. Same-origin only; the backend validates and rate-limits each one. */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Cross-site requests are not allowed." }, 403);
  }
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonResponse({ error: "That message could not be sent." }, 400);
  }
  const input = parsed.data;
  try {
    const token = await readSupportToken();
    switch (input.action) {
      case "send": {
        const { action: _action, ...body } = input;
        const state = await supportApi.send(token, body);
        await writeSupportToken(state.visitorToken);
        return jsonResponse({ conversation: state.conversation, messages: state.messages });
      }
      case "handoff": {
        const state = await supportApi.handoff(token, input.after);
        await writeSupportToken(state.visitorToken);
        return jsonResponse({ conversation: state.conversation, messages: state.messages });
      }
      case "end": {
        const state = await supportApi.end(token, input.after);
        return jsonResponse({ conversation: state.conversation, messages: state.messages });
      }
      case "solved": {
        const state = await supportApi.solved(token, input.solved, input.after);
        return jsonResponse({ conversation: state.conversation, messages: state.messages });
      }
      case "contact": {
        const { action: _action, ...body } = input;
        const state = await supportApi.contact(token, body);
        await writeSupportToken(state.visitorToken);
        return jsonResponse({ conversation: state.conversation, messages: [] });
      }
      case "rating":
        return jsonResponse(await supportApi.rating(token, { rating: input.rating, comment: input.comment }));
      case "read":
        return jsonResponse(await supportApi.read(token));
    }
  } catch (error) {
    return errorResponse(error, `support.${input.action}`);
  }
}
