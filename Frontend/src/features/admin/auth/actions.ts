"use server";

import { cookies, draftMode } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";

import { sessionCookieName } from "@/constants/cookies";
import { safeAdminPath } from "@/features/admin/model/returnPath";
import { authApi } from "@/lib/api/auth";
import { AppError } from "@/lib/app-error";
import { reportError, toUserErrorMessage } from "@/lib/errors/action-error";
import { parseSchema } from "@/lib/parse-schema";
import { adminVerifyPasscodeSchema, loginSchema } from "@/schemas/auth";
import { ERROR_CODES } from "@/types/api";

export type AdminLoginResult = { ok: true; challengeId: string } | { ok: false; error: string };

export type AdminVerifyResult = {
  ok: false;
  error: string;
  /** The challenge can no longer be used (locked after too many attempts, or expired): ask for the password again. */
  restart: boolean;
};

function retryMessage(error: AppError): string {
  const seconds = error.retryAfterSeconds ?? 60;
  const minutes = Math.ceil(seconds / 60);
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

export async function adminLoginAction(formData: FormData): Promise<AdminLoginResult> {
  try {
    const parsed = parseSchema(loginSchema, {
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    });
    const { challengeId } = await authApi.adminLogin(parsed);
    return { ok: true, challengeId };
  } catch (error) {
    if (error instanceof AppError) {
      if (error.statusCode === 400) {
        return { ok: false, error: "Enter your admin email and password." };
      }
      if (error.statusCode === 401 || error.statusCode === 403) {
        return { ok: false, error: "That email and password combination isn't recognised." };
      }
      if (error.statusCode === 429) {
        return { ok: false, error: retryMessage(error) };
      }
    }
    return { ok: false, error: toUserErrorMessage(error, "admin.login") };
  }
}

export async function adminVerifyAction(formData: FormData): Promise<AdminVerifyResult> {
  try {
    const parsed = parseSchema(adminVerifyPasscodeSchema, {
      challengeId: String(formData.get("challengeId") ?? ""),
      otp: String(formData.get("otp") ?? ""),
    });
    await authApi.adminVerify(parsed);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AppError) {
      if (error.code === ERROR_CODES.CHALLENGE_LOCKED) {
        return {
          ok: false,
          restart: true,
          error: "Too many attempts — sign in again.",
        };
      }
      if (error.code === ERROR_CODES.EXPIRED) {
        return { ok: false, restart: true, error: "Your sign-in step expired. Enter your password again." };
      }
      if (error.statusCode === 429) {
        return { ok: false, restart: false, error: retryMessage(error) };
      }
      if (error.statusCode === 400 || error.statusCode === 401) {
        return { ok: false, restart: false, error: "That passcode is incorrect." };
      }
    }
    return { ok: false, restart: false, error: toUserErrorMessage(error, "admin.verify") };
  }
  redirect(safeAdminPath(String(formData.get("next") ?? "")) ?? "/admin");
}

/** Sign out of admin; also leaves storefront preview (Draft Mode) so drafts never linger in this browser. */
export async function adminLogoutAction(): Promise<void> {
  try {
    await authApi.logout();
  } catch (error) {
    reportError(error, "admin.logout");
    const store = await cookies();
    store.delete(sessionCookieName);
  }
  const draft = await draftMode();
  draft.disable();
  redirect("/admin/login");
}
