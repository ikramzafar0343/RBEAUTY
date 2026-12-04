import { toWhatsAppDigits } from "@/constants/site";
import { getEnv } from "@/lib/env";
import { PermanentDeliveryError } from "@/server/notifications/delivery-error";

type WhatsAppProvider = "ultramsg" | "meta";

/** The provider that would be used, or null when no credentials are configured. */
export function configuredWhatsAppProvider(): WhatsAppProvider | null {
  const env = getEnv();
  const ultramsg = Boolean(env.ULTRAMSG_INSTANCE_ID && env.ULTRAMSG_TOKEN);
  const meta = Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
  if (env.WHATSAPP_PROVIDER === "ultramsg") {
    return ultramsg ? "ultramsg" : null;
  }
  if (env.WHATSAPP_PROVIDER === "meta") {
    return meta ? "meta" : null;
  }
  return ultramsg ? "ultramsg" : meta ? "meta" : null;
}

async function assertOk(response: Response, provider: WhatsAppProvider): Promise<void> {
  if (response.ok) {
    return;
  }
  const detail = (await response.text()).slice(0, 300);
  const message = `${provider} WhatsApp send failed (${response.status}): ${detail}`;
  const retryable = response.status === 429 || response.status >= 500;
  throw retryable ? new Error(message) : new PermanentDeliveryError(message);
}

async function sendViaUltraMsg(toDigits: string, body: string, signal: AbortSignal): Promise<void> {
  const env = getEnv();
  const url = `https://api.ultramsg.com/${env.ULTRAMSG_INSTANCE_ID}/messages/chat`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token: env.ULTRAMSG_TOKEN ?? "", to: `+${toDigits}`, body }),
    signal,
  });
  await assertOk(response, "ultramsg");
}

async function sendViaMeta(toDigits: string, body: string, signal: AbortSignal): Promise<void> {
  const env = getEnv();
  const version = env.WHATSAPP_API_VERSION || "v21.0";
  const url = `https://graph.facebook.com/${version}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: toDigits,
      type: "text",
      text: { preview_url: false, body },
    }),
    signal,
  });
  await assertOk(response, "meta");
}

/** Sends one WhatsApp text or throws (unconfigured, invalid phone, provider error, timeout). */
export async function deliverWhatsApp(toPhone: string, body: string, signal: AbortSignal): Promise<void> {
  const provider = configuredWhatsAppProvider();
  if (!provider) {
    throw new PermanentDeliveryError("WhatsApp is not configured");
  }
  const digits = toWhatsAppDigits(toPhone);
  if (!digits) {
    throw new PermanentDeliveryError("Recipient phone cannot be used for WhatsApp");
  }
  if (provider === "meta") {
    await sendViaMeta(digits, body, signal);
    return;
  }
  await sendViaUltraMsg(digits, body, signal);
}
