import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { clientIp, isTrustedProxy, normalizeIp } from "@/server/http/client-ip";

describe("clientIp (contract #1)", () => {
  it("ignores X-Forwarded-For from an untrusted peer", () => {
    assert.equal(clientIp("203.0.113.9", "1.2.3.4"), "203.0.113.9");
  });

  it("uses the right-most entry when the peer is our proxy", () => {
    assert.equal(clientIp("127.0.0.1", "6.6.6.6, 198.51.100.7"), "198.51.100.7");
    assert.equal(clientIp("::ffff:10.0.0.5", "198.51.100.7"), "198.51.100.7");
  });

  it("falls back to the peer when the header is not an IP", () => {
    assert.equal(clientIp("127.0.0.1", "not-an-ip"), "127.0.0.1");
    assert.equal(clientIp("127.0.0.1", undefined), "127.0.0.1");
  });

  it("classifies proxies and normalises addresses", () => {
    assert.equal(isTrustedProxy("172.20.0.3"), true);
    assert.equal(isTrustedProxy("172.32.0.3"), false);
    assert.equal(isTrustedProxy("8.8.8.8"), false);
    assert.equal(normalizeIp("::FFFF:192.168.1.2"), "192.168.1.2");
    assert.equal(normalizeIp("garbage"), "unknown");
  });
});
