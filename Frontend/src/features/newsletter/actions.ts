"use server";

import { newsletterService } from "@/lib/api/newsletter";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { parseSchema } from "@/lib/parse-schema";
import { newsletterSchema } from "@/schemas/auth";

/** `email`: what was typed, sent back after an error because React empties the form after an action. */
export type NewsletterFormState = { error?: string; ok?: boolean; email?: string };

export async function subscribeNewsletterAction(
  _prev: NewsletterFormState,
  formData: FormData,
): Promise<NewsletterFormState> {
  const email = String(formData.get("email") ?? "");
  try {
    const parsed = parseSchema(newsletterSchema, { email });
    await newsletterService.subscribe(parsed.email);
    return { ok: true };
  } catch (error) {
    return { error: toUserErrorMessage(error, "newsletter.subscribe"), email };
  }
}
