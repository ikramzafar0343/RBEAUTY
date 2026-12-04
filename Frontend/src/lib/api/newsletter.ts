import "server-only";

import { apiRequest } from "@/lib/api/client";
import { okSchema } from "@/lib/api/schemas";

export const newsletterService = {
  subscribe: async (email: string) => apiRequest("POST", "/newsletter", { schema: okSchema, body: { email } }),
};
