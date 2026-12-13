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
  /** Customer sign-in; the API sets the session cookie, which the client applies for mutations. */
  login: async (input: { email: string; password: string }) =>
    apiRequest("POST", "/auth/login", { schema: userEnvelopeSchema, body: input }),
  register: async (input: { name: string; email: string; password: string; confirmPassword: string }) =>
    apiRequest("POST", "/auth/register", { schema: userEnvelopeSchema, body: input }),
  forgotPassword: async (email: string) =>
    apiRequest("POST", "/auth/forgot", { schema: z.object({ resetPath: z.string().optional() }), body: { email } }),
  resetPassword: async (input: { token: string; password: string; confirmPassword: string }) =>
    apiRequest("POST", "/auth/reset", { schema: okSchema, body: input }),
  adminLogin: async (input: { email: string; password: string }) =>
    apiRequest("POST", "/auth/admin/login", { schema: z.object({ challengeId: z.string() }), body: input }),
  adminVerify: async (input: { challengeId: string; otp: string }) =>
    apiRequest("POST", "/auth/admin/verify", { schema: userEnvelopeSchema, body: input }),
};
