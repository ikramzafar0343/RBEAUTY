/** Keys whose values are never written to logs (rules §13: redact credentials and personal data). */
const REDACTED_EXACT_KEYS =
  /^(cookie|set-cookie|authorization|x-signature|email|phone|address|postalcode|fullname|name|data|body|headers)$/i;
const REDACTED_PARTIAL_KEYS = /pass(word|code)|secret|token|otp/i;

function isRedactedKey(key: string): boolean {
  return REDACTED_EXACT_KEYS.test(key) || REDACTED_PARTIAL_KEYS.test(key);
}

const MAX_DEPTH = 4;

function redact(value: unknown, depth = 0): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...("code" in value ? { code: String(value.code) } : {}),
      ...("statusCode" in value ? { statusCode: Number(value.statusCode) } : {}),
      ...("digest" in value ? { digest: String(value.digest) } : {}),
      stack: value.stack?.split("\n").slice(0, 8).join("\n"),
    };
  }
  if (Array.isArray(value)) {
    return depth >= MAX_DEPTH ? "[array]" : value.slice(0, 20).map((item) => redact(item, depth + 1));
  }
  if (value && typeof value === "object") {
    if (depth >= MAX_DEPTH) {
      return "[object]";
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, isRedactedKey(key) ? "[redacted]" : redact(entry, depth + 1)]),
    );
  }
  return value;
}

type Level = "info" | "warn" | "error";

/** One structured JSON line per event on stdout/stderr, redacted. */
export function log(level: Level, event: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({
    level,
    time: new Date().toISOString(),
    service: "rbeauty-frontend",
    event,
    ...(redact(fields) as Record<string, unknown>),
  });
  // The logger is the one sanctioned console sink: console works in both the Node.js and
  // Edge runtimes (instrumentation is bundled for both), unlike process.stdout.
  if (level === "info") {
    // eslint-disable-next-line no-console
    console.info(line);
  } else {
    // eslint-disable-next-line no-console
    console.error(line);
  }
}
