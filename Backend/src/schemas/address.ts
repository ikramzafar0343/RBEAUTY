import { z } from "zod";

import { normalizeUsPhone, US_STATE_CODES } from "@/constants/address";

/** Phones type curly quotes and long dashes, and pasted text carries invisible characters; store plain ones. */
function plainText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\u2018\u2019\u201B\u02BC\u2032\u0060\u00B4]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** Single-line text without control characters or angle brackets. */
function line(options: { min: number; max: number; empty: string }) {
  return z
    .string()
    .transform(plainText)
    .pipe(
      z
        .string()
        .min(options.min, options.empty)
        .max(options.max, `Use ${options.max} characters or fewer.`)
        .regex(/^[^\p{Cc}<>]*$/u, "Remove the < and > characters."),
    );
}

const PLACE = /^(?=.*\p{L})[\p{L}\p{M}\p{N} .,'&()/-]*$/u;

/** US ZIP code: 5 digits or ZIP+4. */
function zipCode(value: string): string {
  const text = plainText(value);
  const digits = text.replace(/[\s-]/g, "");
  return /^\d{9}$/.test(digits) ? `${digits.slice(0, 5)}-${digits.slice(5)}` : text;
}

/** One rule set for checkout and saved addresses, so a saved address always passes at checkout. */
export const deliveryAddressFields = {
  fullName: line({ min: 2, max: 120, empty: "Enter your full name." }).refine(
    // Business names too, e.g. Bob's Cuts #2.
    (value) => /\p{L}/u.test(value),
    "Enter your name using letters.",
  ),
  phone: z
    .string()
    // Copied from a link on another page.
    .transform((value) => plainText(value).replace(/^tel:\s*/i, ""))
    .pipe(z.string().min(1, "Enter a phone number.").max(40, "Phone number is too long."))
    .transform((value, ctx) => {
      const phone = normalizeUsPhone(value);
      if (!phone) {
        ctx.addIssue({ code: "custom", message: "Enter a 10-digit US phone number, e.g. 301-555-0123." });
        return z.NEVER;
      }
      return phone;
    }),
  // No house number needed: PO boxes, rural routes and general delivery have none.
  address: line({ min: 3, max: 300, empty: "Enter your street address or PO box." }).refine(
    (value) => /\p{L}/u.test(value),
    "Enter the street name as well.",
  ),
  address2: line({ min: 0, max: 100, empty: "" })
    .nullish()
    .transform((value) => value || null),
  city: line({ min: 2, max: 80, empty: "Enter your city." }).refine((value) => PLACE.test(value), "Enter a valid city name."),
  state: z.string().trim().toUpperCase().pipe(z.enum(US_STATE_CODES, "Choose your state.")),
  postalCode: z
    .string()
    .transform(zipCode)
    .pipe(z.string().min(1, "Enter your ZIP code.").regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code, or ZIP+4 such as 20874-1234.")),
};

export const saveAddressSchema = z.object({
  id: z.uuid().optional(),
  label: z.string().trim().min(1, "Give it a name, e.g. Home.").max(40),
  ...deliveryAddressFields,
  isDefault: z.boolean().default(false),
});

export type SaveAddressInput = z.output<typeof saveAddressSchema>;
