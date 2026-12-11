import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * One adapter for every supported provider: Groq, Google Gemini and DeepSeek all expose the
 * OpenAI-compatible `/chat/completions` API, as do most other services ("openai_compatible").
 */
export const AI_PROVIDER_KINDS = ["groq", "gemini", "deepseek", "openai_compatible"] as const;
export type AiProviderKind = (typeof AI_PROVIDER_KINDS)[number];

export const DEFAULT_BASE_URLS: Record<Exclude<AiProviderKind, "openai_compatible">, string> = {
  groq: "https://api.groq.com/openai/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  deepseek: "https://api.deepseek.com/v1",
};

export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly kind: "rate_limited" | "timeout" | "auth" | "bad_response" | "unavailable" | "blocked_url",
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

function isPrivateAddress(address: string): boolean {
  const ip = address.toLowerCase().replace(/^::ffff:/, "");
  if (isIP(ip) === 4) {
    const [a = 0, b = 0] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224
    );
  }
  return ip === "::1" || ip === "::" || /^f[cd]/.test(ip) || /^fe[89ab]/.test(ip);
}

/** SSRF guard for admin-entered base URLs: https only, and the host must resolve to public addresses. */
export async function assertPublicHttpsUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new AiProviderError("Enter a valid URL", "blocked_url");
  }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) {
    throw new AiProviderError("The base URL must be a plain https:// address", "blocked_url");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((entry) => entry.address);
  if (addresses.length === 0 || addresses.some(isPrivateAddress) || host === "localhost") {
    throw new AiProviderError("The base URL must point to a public internet address", "blocked_url");
  }
  return url;
}

export type ChatTurn = { role: "system" | "user" | "assistant"; content: string };

/** Calls `<baseUrl>/chat/completions`; every failure becomes a typed AiProviderError. */
export async function chatCompletion(input: {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: readonly ChatTurn[];
  maxTokens: number;
  timeoutMs: number;
}): Promise<string> {
  const url = await assertPublicHttpsUrl(`${input.baseUrl.replace(/\/$/, "")}/chat/completions`);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${input.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: input.model, messages: input.messages, max_tokens: input.maxTokens, temperature: 0.2 }),
      redirect: "error",
      signal: AbortSignal.timeout(input.timeoutMs),
    });
  } catch (error) {
    const timeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new AiProviderError(timeout ? `No answer within ${input.timeoutMs} ms` : "Provider unreachable", timeout ? "timeout" : "unavailable");
  }
  const text = await response.text();
  if (!response.ok) {
    const detail = text.slice(0, 200);
    if (response.status === 429) {
      throw new AiProviderError(`Rate limit or quota reached: ${detail}`, "rate_limited");
    }
    if (response.status === 401 || response.status === 403) {
      throw new AiProviderError(`API key rejected: ${detail}`, "auth");
    }
    throw new AiProviderError(`Provider error ${response.status}: ${detail}`, response.status >= 500 ? "unavailable" : "bad_response");
  }
  let content: unknown;
  try {
    content = (JSON.parse(text) as { choices?: Array<{ message?: { content?: unknown } }> }).choices?.[0]?.message?.content;
  } catch {
    throw new AiProviderError("Provider returned invalid JSON", "bad_response");
  }
  if (typeof content !== "string" || !content.trim()) {
    throw new AiProviderError("Provider returned an empty answer", "bad_response");
  }
  return content.trim().slice(0, 2_000);
}
