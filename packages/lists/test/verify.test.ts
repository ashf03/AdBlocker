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
  licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
  attribution: "Example authors",
  updateHours: 24,
  defaultEnabled: true,
  category: "advertising",
  redistribution: "separate-license",
  minBytes: 16
};

function metaFor(text: string): DownloadMeta {
  return {
    id: "test",
    sourceUrl: record.sourceUrl,
    sha256: sha256Hex(text),
    bytes: Buffer.byteLength(text, "utf8"),
    fetchedAt: "2026-12-31T00:00:00.000Z",
    etag: null
  };
}

test("verification accepts a checksum matched list and rejects HTML, truncated, or unlabeled payloads", () => {
  const text = "! Title: EasyList\n! Version: 202612310849\n||ads.example^\n";
  const meta = metaFor(text);
  const verified = verifyDownloadedList(record, text, meta);
  assert.equal(verified.meta.sha256, meta.sha256);
  assert.equal(verified.header.title, "EasyList");
  assert.equal(verified.header.version, "202612310849");

  assert.throws(() =>
    verifyDownloadedList(record, "<html>nope</html>", {
      ...metaFor("<html>nope</html>")
    })
  );
  assert.throws(() => verifyDownloadedList(record, text, { ...meta, bytes: meta.bytes + 8 }));
  const unlabeled = "||ads.example^\n";
  assert.throws(() => verifyDownloadedList(record, unlabeled, metaFor(unlabeled)));
  assert.throws(() => verifyDownloadedList({ ...record, minBytes: 4096 }, text, meta));
});

test("verification accepts a hosts style list that has no Adblock Plus header", () => {
  const text = "# hosts\n0.0.0.0 tracker.example\n";
  const verified = verifyDownloadedList(record, text, metaFor(text));
  assert.equal(verified.header.title, null);
});
