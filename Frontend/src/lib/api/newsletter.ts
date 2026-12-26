import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import { pathSegment, toQuery } from "@/lib/api/path";
import { emptySchema, okSchema, paginationSchema } from "@/lib/api/schemas";

const subscriberSchema = z.object({ id: z.string(), email: z.string(), source: z.string(), createdAt: z.string() });

export type NewsletterSubscriber = z.infer<typeof subscriberSchema>;

const EXPORT_TIMEOUT_MS = 10_000;

export const newsletterService = {
  subscribe: async (email: string) => apiRequest("POST", "/newsletter", { schema: okSchema, body: { email } }),
  listAdmin: async (input: { page: number; limit: number; search: string }) =>
    apiRequest("GET", `/admin/newsletter${toQuery(input)}`, {
      schema: z.object({ subscribers: z.array(subscriberSchema), pagination: paginationSchema }),
    }),
  exportAdmin: async (search: string) =>
    apiRequest("GET", `/admin/newsletter/export${toQuery({ search })}`, {
      schema: z.object({ subscribers: z.array(subscriberSchema), truncated: z.boolean(), limit: z.number() }),
      timeoutMs: EXPORT_TIMEOUT_MS,
    }),
  remove: async (id: string) => apiRequest("DELETE", `/admin/newsletter/${pathSegment(id, z.uuid())}`, { schema: emptySchema }),
};
