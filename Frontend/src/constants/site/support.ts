/** Locale and support-contact constants. */
export const LOCALES = ["en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

export const SUPPORT_EMAIL = "sales@rbeautyusa.com";

export type SupportContact = {
  readonly id: "whatsapp";
  readonly label: string;
  readonly e164: string;
  readonly digits: string;
  readonly display: string;
};

export const SUPPORT_CONTACTS: readonly SupportContact[] = [
  {
    id: "whatsapp",
    label: "WhatsApp",
    e164: "+923214433514",
    digits: "923214433514",
    display: "+92 321 4433514",
  },
];

/** Default shop number as shown to customers (admins can change it under Footer & contact). */
export const SUPPORT_PHONE = SUPPORT_CONTACTS[0]!.display;
/** E.164 for tel: links and WhatsApp */
export const SUPPORT_PHONE_E164 = SUPPORT_CONTACTS[0]!.e164;
export const SUPPORT_PHONE_DIGITS = SUPPORT_CONTACTS[0]!.digits;
export const SUPPORT_WHATSAPP_URL = `https://wa.me/${SUPPORT_PHONE_DIGITS}`;

export function formatSupportContactsLine(): string {
  return SUPPORT_CONTACTS.map((item) => item.display).join(" / ");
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
  const digits = phone.replace(/\D/g, "");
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

/** What is wrong with a typed shop phone, or null. Empty is fine: it hides the phone everywhere. */
export function supportPhoneProblem(phone: string): string | null {
  return phone.trim() === "" || toWhatsAppDigits(phone)
    ? null
    : "Shop phone: include the country code, for example +1 301 555 0123, or leave it empty to hide it.";
}

/**
 * Digits of the shop phone setting. Never stored (undefined or null) means the default number;
 * an empty or unreadable value means no phone (null), so customers never get a number the owner
 * did not choose.
 */
export function resolveSupportPhoneDigits(phone?: string | null): string | null {
  return phone === undefined || phone === null ? SUPPORT_PHONE_DIGITS : toWhatsAppDigits(phone);
}

/** Shop phone as shown to customers; "" when there is none to show. */
export function formatSupportPhoneDisplay(phone?: string | null): string {
  const digits = resolveSupportPhoneDigits(phone);
  if (!digits) {
    return "";
  }
  if (digits.startsWith("1")) {
    return `+1 ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return digits.startsWith("92") && digits.length === 12
    ? `+92 ${digits.slice(2, 5)} ${digits.slice(5)}`
    : `+${digits}`;
}

/** For tel: links; null when there is no phone to call. */
export function supportPhoneE164(phone?: string | null): string | null {
  const digits = resolveSupportPhoneDigits(phone);
  return digits ? `+${digits}` : null;
}

/** wa.me link; null when there is no phone, so callers must leave the WhatsApp link out. */
export function supportWhatsAppUrlFromPhone(phone?: string | null, prefill?: string): string | null {
  const digits = resolveSupportPhoneDigits(phone);
  if (!digits) {
    return null;
  }
  return prefill?.trim() ? `https://wa.me/${digits}?text=${encodeURIComponent(prefill.trim())}` : `https://wa.me/${digits}`;
}
