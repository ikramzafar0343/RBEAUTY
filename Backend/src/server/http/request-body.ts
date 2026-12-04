import type { IncomingMessage } from "node:http";

import { AppError } from "@/lib/app-error";
import { ERROR_CODES } from "@/types/api";

/**
 * Reads the request body up to `maxBytes`. A declared Content-Length over the cap is
 * rejected before any byte is read; a body that grows past it is cut off mid-stream.
 */
export async function readBody(req: IncomingMessage, maxBytes: number): Promise<string> {
  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw AppError.payloadTooLarge();
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    size += buffer.length;
    if (size > maxBytes) {
      req.destroy();
      throw AppError.payloadTooLarge();
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function parseJsonBody(rawBody: string, contentType: string | undefined): unknown {
  if (rawBody.length === 0) {
    return {};
  }
  if (contentType && !/^application\/(.+\+)?json\b/i.test(contentType)) {
    throw new AppError("Request body must be JSON", 415, ERROR_CODES.UNSUPPORTED_MEDIA_TYPE);
  }
  try {
    return JSON.parse(rawBody) as unknown;
  } catch {
    throw AppError.validation([{ field: "body", message: "Invalid JSON" }]);
  }
}
