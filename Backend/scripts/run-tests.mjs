/**
 * Unit checks that must run against the real TypeScript modules (no copies).
 * tsx's loader resolves the `@/` path aliases from tsconfig.json.
 * Run: npm test --prefix Backend
 */
import assert from "node:assert/strict";

import { register } from "tsx/esm/api";

register();

const { parseBytesRange } = await import("../src/server/http/serve-upload.ts");

assert.deepEqual(parseBytesRange("bytes=0-9", 100), { start: 0, end: 9 });
assert.deepEqual(parseBytesRange("bytes=50-", 100), { start: 50, end: 99 });
assert.deepEqual(parseBytesRange("bytes=-20", 100), { start: 80, end: 99 });
assert.deepEqual(parseBytesRange("bytes=90-200", 100), { start: 90, end: 99 });
assert.equal(parseBytesRange("bytes=200-300", 100), null);
assert.equal(parseBytesRange("bytes=10-5", 100), null);
assert.equal(parseBytesRange("bytes=0-1,5-6", 100), null);
assert.equal(parseBytesRange(undefined, 100), null);
console.log("ok parseBytesRange (src/server/http/serve-upload.ts)");
