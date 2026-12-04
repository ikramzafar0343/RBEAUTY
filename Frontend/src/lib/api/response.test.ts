import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { z } from "zod";

import { MAX_RESPONSE_BYTES, readApiResponse } from "@/lib/api/response";
import { AppError } from "@/lib/app-error";
import { ERROR_CODES } from "@/types/api";

const schema = z.object({ id: z.string() });

function json(body: unknown, status = 200, contentType = "application/json; charset=utf-8", extra: HeadersInit = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": contentType, ...extra } });
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof AppError, "expected an AppError");
    return error;
  }
  assert.fail("expected the promise to reject");
}

describe("readApiResponse (contract #3)", () => {
  it("returns validated data for any 2xx", async () => {
    assert.deepEqual(await readApiResponse(json({ data: { id: "a" } }, 201), schema), { id: "a" });
    assert.deepEqual(await readApiResponse(json({ data: { id: "b" } }, 200), schema), { id: "b" });
  });

  it("accepts an empty 204 only when the schema allows no data", async () => {
    assert.equal(await readApiResponse(new Response(null, { status: 204 }), z.undefined()), undefined);
    const error = await rejection(readApiResponse(new Response(null, { status: 204 }), schema));
    assert.equal(error.code, ERROR_CODES.UPSTREAM_INVALID);
  });

  it("rejects payloads that do not match the schema", async () => {
    const error = await rejection(readApiResponse(json({ data: { id: 42 } }), schema));
    assert.equal(error.code, ERROR_CODES.UPSTREAM_INVALID);
    assert.match(error.message, /schema mismatch/);
  });

  it("rejects non-JSON content types (e.g. an HTML proxy error page)", async () => {
    const response = new Response("<html>502</html>", { status: 502, headers: { "content-type": "text/html" } });
    const error = await rejection(readApiResponse(response, schema));
    assert.equal(error.code, ERROR_CODES.UPSTREAM_INVALID);
    assert.equal(error.statusCode, 502);
  });

  it("rejects bodies larger than the cap", async () => {
    const response = json({ data: { id: "x" } }, 200, "application/json", {
      "content-length": String(MAX_RESPONSE_BYTES + 1),
    });
    const error = await rejection(readApiResponse(response, schema));
    assert.equal(error.code, ERROR_CODES.UPSTREAM_INVALID);
  });

  it("maps the legacy error envelope", async () => {
    const response = json(
      { error: { code: "VALIDATION_FAILED", message: "Validation failed", fields: [{ field: "email", message: "Bad" }] } },
      400,
    );
    const error = await rejection(readApiResponse(response, schema));
    assert.equal(error.code, ERROR_CODES.VALIDATION_FAILED);
    assert.equal(error.statusCode, 400);
    assert.deepEqual(error.fields, [{ field: "email", message: "Bad" }]);
  });

  it("maps RFC 9457 problem+json with requestId and Retry-After", async () => {
    const response = json(
      { type: "about:blank", title: "Too Many Requests", status: 429, detail: "Slow down", code: "RATE_LIMITED", requestId: "req-1" },
      429,
      "application/problem+json",
      { "retry-after": "30" },
    );
    const error = await rejection(readApiResponse(response, schema));
    assert.equal(error.code, ERROR_CODES.RATE_LIMITED);
    assert.equal(error.message, "Slow down");
    assert.equal(error.requestId, "req-1");
    assert.equal(error.retryAfterSeconds, 30);
  });

  it("treats an idempotent replay (200 + Idempotent-Replayed) as success", async () => {
    const replay = json({ data: { id: "same" } }, 200, "application/json", { "idempotent-replayed": "true" });
    assert.deepEqual(await readApiResponse(replay, schema), { id: "same" });
  });

  it("keeps SERVICE_UNAVAILABLE (503) as a known code", async () => {
    const error = await rejection(readApiResponse(json({ error: { code: "SERVICE_UNAVAILABLE", message: "x" } }, 503), schema));
    assert.equal(error.code, ERROR_CODES.SERVICE_UNAVAILABLE);
    assert.equal(error.statusCode, 503);
  });

  it("maps unknown error codes to INTERNAL", async () => {
    const error = await rejection(readApiResponse(json({ error: { code: "SOMETHING_NEW", message: "x" } }, 500), schema));
    assert.equal(error.code, ERROR_CODES.INTERNAL);
  });
});
