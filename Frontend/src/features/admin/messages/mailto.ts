import { brandName } from "@/constants/brand";

/** Opens the shop owner's mail client with a reply addressed to the customer. */
export function contactMailtoHref(input: { name: string; email: string; message: string }): string {
  const subject = `Re: your message to ${brandName}`;
  const body = `Hi ${input.name},\r\n\r\nThank you for writing to ${brandName}.\r\n\r\n---\r\nYour message:\r\n${input.message.replace(/\r?\n/g, "\r\n")}\r\n`;
  // Mail apps decode %20 but show the "+" that URLSearchParams would write for a space.
  return `mailto:${encodeURIComponent(input.email).replace("%40", "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
