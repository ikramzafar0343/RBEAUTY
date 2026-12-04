import { z } from "zod";

import { AppError } from "@/lib/app-error";
import { ERROR_CODES, type ErrorCode, type FieldError } from "@/types/api";

/** Upper bound for any upstream JSON body read by the BFF (cap response size as well as request size). */
export const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;

const JSON_CONTENT_TYPES = new Set(["application/json", "application/problem+json"]);

const KNOWN_CODES = new Set<string>(Object.values(ERROR_CODES));

const fieldErrorSchema = z.object({ field: z.string(), message: z.string() });

/** Legacy envelope `{ error: { code, message, fields } }` plus RFC 9457 fields (team contract #3). */
const errorBodySchema = z.object({
  error: z
    .object({
      code: z.string().optional(),
      message: z.string().optional(),
      fields: z.array(fieldErrorSchema).optional(),
    })
    .optional(),
  code: z.string().optional(),
  title: z.string().optional(),
  detail: z.string().optional(),
  requestId: z.string().optional(),
  fields: z.array(fieldErrorSchema).optional(),
});

const successEnvelopeSchema = z.object({ data: z.unknown() });

function mediaType(response: Response): string {
  return (response.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
}

function toErrorCode(raw: string | undefined): ErrorCode {
  return raw && KNOWN_CODES.has(raw) ? (raw as ErrorCode) : ERROR_CODES.INTERNAL;
}

function retryAfterSeconds(response: Response): number | undefined {
  const raw = response.headers.get("retry-after");
  const seconds = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

function requestIdHeader(response: Response): string | undefined {
  return response.headers.get("x-request-id") ?? response.headers.get("x-correlation-id") ?? undefined;
}

export function invalidUpstream(detail: string, status = 502): AppError {
  return new AppError(`Invalid upstream response: ${detail}`, status, ERROR_CODES.UPSTREAM_INVALID);
}

async function readBoundedText(response: Response): Promise<string> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > MAX_RESPONSE_BYTES) {
    throw invalidUpstream(`body of ${declared} bytes exceeds ${MAX_RESPONSE_BYTES}`, response.status);
  }
  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > MAX_RESPONSE_BYTES) {
    throw invalidUpstream(`body exceeds ${MAX_RESPONSE_BYTES} bytes`, response.status);
  }
  return text;
}

async function readJson(response: Response): Promise<unknown> {
  const type = mediaType(response);
  if (!JSON_CONTENT_TYPES.has(type)) {
    throw invalidUpstream(`unexpected content type "${type || "none"}" (status ${response.status})`, response.status);
  }
  const text = await readBoundedText(response);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw invalidUpstream(`malformed JSON (status ${response.status})`, response.status);
  }
}

function toAppError(response: Response, body: unknown): AppError {
  const parsed = errorBodySchema.safeParse(body);
  if (!parsed.success) {
    return invalidUpstream(`unrecognised error body (status ${response.status})`, response.status);
  }
  const { error, code, title, detail, requestId, fields } = parsed.data;
  const message = error?.message ?? detail ?? title ?? `Request failed with status ${response.status}`;
  const fieldErrors: FieldError[] = error?.fields ?? fields ?? [];
  return new AppError(
    message,
    response.status,
    toErrorCode(error?.code ?? code),
    fieldErrors,
    retryAfterSeconds(response),
    requestId ?? requestIdHeader(response),
  );
}

/**
 * Turn an upstream response into a validated DTO or an `AppError`.
 * Any 2xx is success; JSON and problem+json are the only accepted bodies; the `data`
 * payload must satisfy `schema` — no casting of unvalidated JSON into trusted types.
 */
export async function readApiResponse<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  if (response.ok && (response.status === 204 || response.headers.get("content-length") === "0")) {
    const empty = schema.safeParse(undefined);
    if (!empty.success) {
      throw invalidUpstream(`empty ${response.status} body where data was required`);
    }
    return empty.data;
  }
  const body = await readJson(response);
  if (!response.ok) {
    throw toAppError(response, body);
  }
  const envelope = successEnvelopeSchema.safeParse(body);
  if (!envelope.success) {
    throw invalidUpstream("missing data envelope");
  }
  const result = schema.safeParse(envelope.data.data);
  if (!result.success) {
    const issues = result.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".") || "data"}: ${issue.message}`)
      .join("; ");
    throw invalidUpstream(`schema mismatch (${issues})`);
  }
  return result.data;
}
