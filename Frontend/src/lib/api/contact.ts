import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";

const contactCreatedSchema = z.object({ id: z.string() });

export const contactService = {
  create: async (input: { name: string; email: string; message: string }) =>
    apiRequest("POST", "/contact", { schema: contactCreatedSchema, body: input }),
};
