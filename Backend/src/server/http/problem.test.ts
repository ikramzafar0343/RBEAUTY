import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { AppError } from "@/lib/app-error";
import { toProblem } from "@/server/http/problem";

describe("toProblem (contract #3)", () => {
  it("renders RFC 9457 fields plus the legacy envelope", () => {
    const problem = toProblem(AppError.validation([{ field: "email", message: "Required" }]), "req-1", "/auth/login");
    assert.equal(problem.status, 400);
    assert.equal(problem.body.type, "urn:problem-type:rbeauty:validation-failed");
    assert.equal(problem.body.requestId, "req-1");
    assert.equal(problem.body.instance, "/auth/login");
    assert.deepEqual(problem.body.errors, [{ field: "email", message: "Required" }]);
    assert.equal(problem.body.error.code, "VALIDATION_FAILED");
    assert.deepEqual(problem.body.error.fields, [{ field: "email", message: "Required" }]);
  });

  it("never leaks unknown error messages", () => {
    const problem = toProblem(new Error("password=hunter2 in SQL"), "req-2");
    assert.equal(problem.status, 500);
    assert.equal(problem.body.detail, "Internal server error");
    assert.equal(JSON.stringify(problem.body).includes("hunter2"), false);
  });

  it("sets Retry-After on 429", () => {
    const problem = toProblem(AppError.rateLimited(42), "req-3");
    assert.equal(problem.status, 429);
    assert.equal(problem.headers["Retry-After"], "42");
  });
});
