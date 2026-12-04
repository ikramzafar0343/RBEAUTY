import { z } from "zod";

import { AppError } from "@/lib/app-error";

/** Identifier formats accepted in upstream URL paths and route params. */
export const productIdSchema = z.uuid();
export const orderNumberSchema = z.string().trim().regex(/^[A-Za-z0-9-]{4,40}$/);
export const slugSchema = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Validate an identifier and encode it for use as one URL path segment. */
export function pathSegment(value: string, schema: z.ZodType<string>, field = "id"): string {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw AppError.validation([{ field, message: `Invalid ${field}` }]);
  }
  return encodeURIComponent(parsed.data);
}

/** Serialize query parameters, skipping undefined/empty values. */
export function toQuery(values: Record<string, string | number | boolean | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === "") {
      continue;
    }
    params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}
