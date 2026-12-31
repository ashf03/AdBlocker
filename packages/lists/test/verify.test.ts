// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import test from "node:test";
import { sha256Hex, verifyDownloadedList } from "../src/verify.ts";
import type { DownloadMeta, ListRecord } from "../src/model.ts";

const record: ListRecord = {
  id: "test",
  title: "Test",
  sourceUrl: "https://filters.example/list.txt",
  homepageUrl: "https://filters.example/",
  license: "CC-BY-SA-3.0",
  attribution: "Example authors",
  updateHours: 24,
  defaultEnabled: true
};

test("verification accepts a checksum matched list and rejects HTML or truncated payloads", () => {
  const text = "! test\n||ads.example^\n";
  const meta: DownloadMeta = {
    id: "test",
    sourceUrl: record.sourceUrl,
    sha256: sha256Hex(text),
    bytes: Buffer.byteLength(text, "utf8"),
    fetchedAt: "2026-12-31T00:00:00.000Z",
    etag: null
  };
  const verified = verifyDownloadedList(record, text, meta);
  assert.equal(verified.meta.sha256, meta.sha256);

  assert.throws(() => verifyDownloadedList(record, "<html>nope</html>", { ...meta, sha256: sha256Hex("<html>nope</html>"), bytes: Buffer.byteLength("<html>nope</html>", "utf8") }));
  assert.throws(() => verifyDownloadedList(record, text, { ...meta, bytes: meta.bytes + 8 }));
});
