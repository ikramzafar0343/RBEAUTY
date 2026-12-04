import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { checkUpload, maxUploadBytes, resolveUploadMimeType } from "@/lib/upload-policy";

const MB = 1024 * 1024;

describe("upload policy", () => {
  it("normalises MIME types from type or extension", () => {
    assert.equal(resolveUploadMimeType({ type: "video/x-quicktime", name: "a.mov" }), "video/quicktime");
    assert.equal(resolveUploadMimeType({ type: "", name: "PHOTO.JPG" }), "image/jpeg");
    assert.equal(resolveUploadMimeType({ type: "", name: "noext" }), "application/octet-stream");
  });

  it("rejects SVG and unknown types", () => {
    const svg = checkUpload("media", { type: "image/svg+xml", name: "x.svg", size: 10 });
    assert.equal(svg.ok, false);
    assert.equal(svg.ok ? 0 : svg.status, 415);
  });

  it("applies per-kind size caps", () => {
    assert.equal(checkUpload("media", { type: "image/png", name: "a.png", size: 5 * MB }).ok, true);
    const tooBig = checkUpload("media", { type: "image/png", name: "a.png", size: 5 * MB + 1 });
    assert.equal(tooBig.ok ? 0 : tooBig.status, 413);
    assert.equal(checkUpload("hero-video", { type: "image/png", name: "a.png", size: 10 }).ok, false);
    assert.equal(checkUpload("custom-logo", { type: "video/mp4", name: "a.mp4", size: 10 }).ok, false);
    assert.equal(maxUploadBytes("media"), 25 * MB);
  });

  it("rejects empty files", () => {
    const empty = checkUpload("media", { type: "image/png", name: "a.png", size: 0 });
    assert.equal(empty.ok ? 0 : empty.status, 400);
  });
});
