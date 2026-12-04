import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { sessionCookieName } from "@/constants/cookies";
import { buildForwardedCookieHeader, parseForwardedSetCookie, selectClientIp } from "@/lib/api/forwarding";

describe("selectClientIp (contract #1)", () => {
  it("forwards the nginx X-Real-IP value", () => {
    assert.equal(selectClientIp("203.0.113.7"), "203.0.113.7");
    assert.equal(selectClientIp(" 2001:db8::1 "), "2001:db8::1");
  });

  it("forwards nothing when the header is missing or not an IP", () => {
    assert.equal(selectClientIp(null), undefined);
    assert.equal(selectClientIp(""), undefined);
    assert.equal(selectClientIp("1.2.3.4, 5.6.7.8"), undefined);
    assert.equal(selectClientIp("evil.example"), undefined);
  });
});

describe("buildForwardedCookieHeader", () => {
  it("forwards only the session cookie", () => {
    const header = buildForwardedCookieHeader([
      { name: sessionCookieName, value: "abc123" },
      { name: "rbeautyCart", value: "secret-cart" },
      { name: "_ga", value: "tracking" },
    ]);
    assert.equal(header, `${sessionCookieName}=abc123`);
  });

  it("returns undefined when no allowlisted cookie is present", () => {
    assert.equal(buildForwardedCookieHeader([{ name: "rbeautyCart", value: "x" }]), undefined);
  });

  it("encodes values with cookie-unsafe characters", () => {
    assert.equal(
      buildForwardedCookieHeader([{ name: sessionCookieName, value: "a b;c" }]),
      `${sessionCookieName}=a%20b%3Bc`,
    );
  });
});

describe("parseForwardedSetCookie", () => {
  it("parses the session cookie and its attributes", () => {
    assert.deepEqual(parseForwardedSetCookie(`${sessionCookieName}=tok%20en; HttpOnly; Path=/; Max-Age=600`), {
      name: sessionCookieName,
      value: "tok en",
      path: "/",
      maxAge: 600,
    });
  });

  it("ignores cookies outside the allowlist and malformed lines", () => {
    assert.equal(parseForwardedSetCookie("other=1; Path=/"), null);
    assert.equal(parseForwardedSetCookie("=novalue"), null);
    assert.equal(parseForwardedSetCookie(`${sessionCookieName}=%E0%A4%A`), null);
  });
});
