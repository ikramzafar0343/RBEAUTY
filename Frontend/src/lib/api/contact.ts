import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import { pathSegment } from "@/lib/api/path";
import { emptySchema } from "@/lib/api/schemas";

const contactCreatedSchema = z.object({ id: z.string() });

const contactStatusSchema = z.enum(["new", "read", "replied"]);

const contactMessageSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  message: z.string(),
  status: contactStatusSchema,
  created_at: z.string(),
});

export type ContactMessage = z.infer<typeof contactMessageSchema>;
export type ContactStatus = z.infer<typeof contactStatusSchema>;

export const contactService = {
  create: async (input: { name: string; email: string; message: string }) =>
    apiRequest("POST", "/contact", { schema: contactCreatedSchema, body: input }),

  listAdmin: async () => apiRequest("GET", "/admin/contact", { schema: z.array(contactMessageSchema) }),

  setStatus: async (id: string, status: ContactStatus) =>
    apiRequest("PATCH", `/admin/contact/${pathSegment(id, z.uuid())}`, {
      schema: contactMessageSchema,
      body: { status },
    }),

  remove: async (id: string) =>
    apiRequest("DELETE", `/admin/contact/${pathSegment(id, z.uuid())}`, {
      schema: emptySchema,
    }),
};
