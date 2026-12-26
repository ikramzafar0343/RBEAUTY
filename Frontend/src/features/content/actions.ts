"use server";

import { contactService } from "@/lib/api/contact";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { parseSchema } from "@/lib/parse-schema";
import { contactSchema } from "@/schemas/content";

/** `values`: what was typed, sent back after an error because React empties the form after an action. */
export type ContactFormState = {
  error?: string;
  ok?: boolean;
  values?: { name: string; email: string; message: string };
};

export async function contactAction(_prev: ContactFormState, formData: FormData): Promise<ContactFormState> {
  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    message: String(formData.get("message") ?? ""),
  };
  try {
    const parsed = parseSchema(contactSchema, values);
    await contactService.create(parsed);
    return { ok: true };
  } catch (error) {
    return { error: toUserErrorMessage(error, "content.contact"), values };
  }
}
