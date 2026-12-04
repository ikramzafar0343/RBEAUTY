import "server-only";

import { z } from "zod";

import { ROLES } from "@/constants/roles";
import { apiRequest } from "@/lib/api/client";
import { okSchema } from "@/lib/api/schemas";

const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(ROLES),
  avatarUrl: z.string().nullable(),
});

export type AuthUser = Readonly<z.infer<typeof authUserSchema>>;

const userEnvelopeSchema = z.object({ user: authUserSchema });

export const authApi = {
  me: async () => apiRequest("GET", "/auth/me", { schema: userEnvelopeSchema }),
  logout: async () => apiRequest("POST", "/auth/logout", { schema: okSchema, body: {} }),
  adminLogin: async (input: { email: string; password: string }) =>
    apiRequest("POST", "/auth/admin/login", { schema: z.object({ challengeId: z.string() }), body: input }),
  adminVerify: async (input: { challengeId: string; otp: string }) =>
    apiRequest("POST", "/auth/admin/verify", { schema: userEnvelopeSchema, body: input }),
};
