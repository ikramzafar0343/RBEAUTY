"use server";

import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";

import { sessionCookieName } from "@/constants/cookies";
import { accountApi } from "@/lib/api/account";
import { authApi } from "@/lib/api/auth";
import { AppError } from "@/lib/app-error";
import { mergeBags } from "@/lib/bag-merge";
import { readCart, writeCart } from "@/lib/cart-cookie";
import { reportError, toUserErrorMessage } from "@/lib/errors/action-error";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from "@/schemas/auth";
import { ERROR_CODES } from "@/types/api";

export type AuthFormState = {
  error?: string;
  fields?: Partial<Record<string, string>>;
  /** Echo of what was typed (never the password), so a failed submit keeps the form filled. */
  values?: { name?: string; email?: string };
  done?: boolean;
  /** Local development only: the API returns the reset link when no mail server is set up. */
  resetPath?: string;
};

/** Only same-site paths: an absolute or protocol-relative `next` could send the shopper elsewhere. */
function safeNext(raw: FormDataEntryValue | null): string {
  const value = typeof raw === "string" ? raw : "";
  return value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/account";
}

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]): Partial<Record<string, string>> {
  const fields: Partial<Record<string, string>> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    fields[key] ??= issue.message;
  }
  return fields;
}

function tooManyAttempts(error: AppError): string {
  const minutes = Math.ceil((error.retryAfterSeconds ?? 60) / 60);
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

/** The bag saved on the account and the one in this browser become one, in both places. */
async function restoreAccountBag(): Promise<void> {
  try {
    const [local, saved] = await Promise.all([readCart(), accountApi.getBag()]);
    await writeCart(mergeBags(local, saved));
  } catch (error) {
    reportError(error, "account.bag.restore");
  }
}

export async function signInAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const values = { email: text(formData, "email") };
  const parsed = loginSchema.safeParse({ email: values.email, password: text(formData, "password") });
  if (!parsed.success) {
    return { values, fields: fieldErrors(parsed.error.issues), error: "Enter your email and password." };
  }
  try {
    await authApi.login(parsed.data);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AppError) {
      if (error.statusCode === 401) {
        return { values, error: "That email and password don't match an account." };
      }
      if (error.statusCode === 403) {
        return { values, error: "Store staff sign in at /admin/login." };
      }
      if (error.statusCode === 429) {
        return { values, error: tooManyAttempts(error) };
      }
    }
    return { values, error: toUserErrorMessage(error, "account.login") };
  }
  await restoreAccountBag();
  redirect(safeNext(formData.get("next")));
}

export async function signUpAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const values = { name: text(formData, "name"), email: text(formData, "email") };
  const parsed = registerSchema.safeParse({
    ...values,
    password: text(formData, "password"),
    confirmPassword: text(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    return { values, fields: fieldErrors(parsed.error.issues), error: "Check the highlighted fields." };
  }
  try {
    await authApi.register(parsed.data);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AppError && error.statusCode === 409) {
      return { values, fields: { email: "An account with this email already exists. Sign in instead." } };
    }
    if (error instanceof AppError && error.statusCode === 429) {
      return { values, error: tooManyAttempts(error) };
    }
    return { values, error: toUserErrorMessage(error, "account.register") };
  }
  await restoreAccountBag();
  redirect(safeNext(formData.get("next")));
}

/** Signs out (shopper or staff: one shared session). A form may pass `next` to return somewhere other than home. */
export async function signOutAction(formData?: FormData): Promise<void> {
  try {
    await authApi.logout();
  } catch (error) {
    reportError(error, "account.logout");
  }
  const store = await cookies();
  store.delete(sessionCookieName);
  redirect(formData?.get("next") ? safeNext(formData.get("next")) : "/");
}

export async function forgotPasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const values = { email: text(formData, "email") };
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return { values, fields: { email: "Enter the email you signed up with." } };
  }
  try {
    const result = await authApi.forgotPassword(parsed.data.email);
    // Same answer whether or not the email has an account, so the form can't be used to probe emails.
    return result.resetPath ? { done: true, resetPath: result.resetPath } : { done: true };
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 429) {
      return { values, error: tooManyAttempts(error) };
    }
    return { values, error: toUserErrorMessage(error, "account.forgot") };
  }
}

export async function resetPasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = resetPasswordSchema.safeParse({
    token: text(formData, "token"),
    password: text(formData, "password"),
    confirmPassword: text(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    const fields = fieldErrors(parsed.error.issues);
    return fields.token ? { error: "This reset link is incomplete. Request a new one." } : { fields };
  }
  try {
    await authApi.resetPassword(parsed.data);
    return { done: true };
  } catch (error) {
    if (error instanceof AppError && (error.statusCode === 401 || error.code === ERROR_CODES.EXPIRED)) {
      return { error: "This reset link has expired or was already used. Request a new one." };
    }
    return { error: toUserErrorMessage(error, "account.reset") };
  }
}
