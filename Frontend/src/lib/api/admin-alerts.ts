import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";

const channelSchema = z.object({ configured: z.boolean(), failed: z.number(), skipped: z.number(), stuck: z.number() });

const alertsSchema = z.object({
  orders: z.number(),
  messages: z.number(),
  chats: z.number(),
  delivery: z.object({ days: z.number(), email: channelSchema, whatsapp: channelSchema }).nullable(),
});

export const adminAlertsApi = {
  get: () => apiRequest("GET", "/admin/alerts", { schema: alertsSchema }),
};
