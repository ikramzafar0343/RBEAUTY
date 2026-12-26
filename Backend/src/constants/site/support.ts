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
/** Default stored value of the shop phone field (national format, no spaces). */
export const SUPPORT_PHONE_LOCAL = "03214433514";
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

/** Normalize PK / international phones to WhatsApp digits (country code, no +). */
export function toWhatsAppDigits(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) {
    return null;
  }
  if (digits.startsWith("92") && digits.length >= 12) {
    return digits.slice(0, 12);
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith("3")) {
    return `92${digits}`;
  }
  return digits;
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
