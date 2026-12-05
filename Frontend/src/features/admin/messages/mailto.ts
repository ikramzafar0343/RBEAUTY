import { brandName } from "@/constants/brand";

/** Opens the shop owner's mail client with a reply addressed to the customer. */
export function contactMailtoHref(input: { name: string; email: string; message: string }): string {
  const subject = `Re: your message to ${brandName}`;
  const body = `Hi ${input.name},\n\nThank you for writing to ${brandName}.\n\n---\nYour message:\n${input.message}\n`;
  const params = new URLSearchParams({
    subject,
    body,
  });
  return `mailto:${input.email}?${params.toString()}`;
}
