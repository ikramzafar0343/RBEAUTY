/** Locale and support-contact constants. */
export const LOCALES = ["en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

export const SUPPORT_EMAIL = "sales@rbeautyusa.com";

export type SupportContact = {
  readonly id: "pk";
  readonly label: string;
  readonly e164: string;
  readonly digits: string;
  readonly display: string;
};

export const SUPPORT_CONTACTS: readonly SupportContact[] = [
  {
    id: "pk",
    label: "Pakistan",
    e164: "+923214433514",
    digits: "923214433514",
    display: "+92 321 4433514",
  },
];

/** Display form for customers (Pakistan line) */
export const SUPPORT_PHONE = SUPPORT_CONTACTS[0]!.display;
/** Local Pakistan mobile (no spaces) */
export const SUPPORT_PHONE_LOCAL = "03214433514";
/** E.164 for tel: links and WhatsApp */
export const SUPPORT_PHONE_E164 = SUPPORT_CONTACTS[0]!.e164;
export const SUPPORT_PHONE_DIGITS = SUPPORT_CONTACTS[0]!.digits;
export const SUPPORT_WHATSAPP_URL = `https://wa.me/${SUPPORT_PHONE_DIGITS}`;
export const SUPPORT_ADDRESS = "12 Gulberg III, Lahore, Pakistan 54000";

export function formatSupportContactsLine(): string {
  return SUPPORT_CONTACTS.map((item) => `${item.display} (${item.label})`).join(" / ");
}

export function supportWhatsAppUrl(prefill?: string): string {
  if (!prefill?.trim()) {
    return SUPPORT_WHATSAPP_URL;
  }
  return `${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(prefill.trim())}`;
}

/**
 * WhatsApp digits (country code, no +) or null when the country is not clear. Numbers without a
 * country code are read as US numbers; international ones need "+", "00" or 12 to 15 digits.
 */
export function toWhatsAppDigits(phone: string): string | null {
  // Checkout stores extensions as " ext. 12"; WhatsApp has none.
  const digits = phone.replace(/ ext\. \d+$/, "").replace(/\D/g, "");
  if (phone.trim().startsWith("+")) {
    const valid = digits.startsWith("1") ? digits.length === 11 : digits.length >= 8 && digits.length <= 15;
    return valid && !digits.startsWith("0") ? digits : null;
  }
  if (digits.startsWith("00")) {
    return toWhatsAppDigits(`+${digits.slice(2)}`);
  }
  if (/^1?[2-9]\d{9}$/.test(digits)) {
    return digits.length === 10 ? `1${digits}` : digits;
  }
  return /^[2-9]\d{11,14}$/.test(digits) ? digits : null;
}

export function resolveSupportPhoneDigits(phone?: string | null): string {
  return toWhatsAppDigits(phone ?? "") ?? SUPPORT_PHONE_DIGITS;
}

export function formatSupportPhoneDisplay(phone?: string | null): string {
  const digits = resolveSupportPhoneDigits(phone);
  const known = SUPPORT_CONTACTS.find((item) => item.digits === digits);
  if (known) {
    return known.display;
  }
  if (digits.startsWith("92") && digits.length === 12) {
    const local = `0${digits.slice(2)}`;
    return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  }
  if (digits.startsWith("1") && digits.length === 11) {
    return `+1 ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  const trimmed = String(phone ?? "").trim();
  return trimmed || SUPPORT_PHONE;
}

export function supportPhoneE164(phone?: string | null): string {
  return `+${resolveSupportPhoneDigits(phone)}`;
}

export function supportWhatsAppUrlFromPhone(phone?: string | null, prefill?: string): string {
  const base = `https://wa.me/${resolveSupportPhoneDigits(phone)}`;
  if (!prefill?.trim()) {
    return base;
  }
  return `${base}?text=${encodeURIComponent(prefill.trim())}`;
}
