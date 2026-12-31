// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { createHash } from "node:crypto";
import { looksLikeFilterList, parseListHeader } from "./metadata.js";
import type { DownloadMeta, ListRecord, VerifiedList } from "./model.js";

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function verifyDownloadedList(record: ListRecord, text: string, meta: DownloadMeta): VerifiedList {
  if (meta.id !== record.id) {
    throw new Error(`download metadata for ${record.id} does not match the catalog identifier`);
  }
  if (meta.sourceUrl !== record.sourceUrl) {
    throw new Error(`download metadata for ${record.id} does not match the catalog URL`);
  }
  if (text.trim() === "") {
    throw new Error(`list ${record.id} is empty`);
  }
  if (Buffer.byteLength(text, "utf8") < record.minBytes) {
    throw new Error(`list ${record.id} is smaller than the catalog minimum and looks truncated`);
  }
  if (meta.bytes !== Buffer.byteLength(text, "utf8")) {
    throw new Error(`list ${record.id} is truncated or expanded relative to its recorded size`);
  }
  const digest = sha256Hex(text);
  if (digest !== meta.sha256) {
    throw new Error(`list ${record.id} failed checksum verification`);
  }
  if (record.sha256 && record.sha256 !== digest) {
    throw new Error(`list ${record.id} does not match the pinned catalog checksum`);
  }
  const head = text.slice(0, 256).toLowerCase();
  if (head.includes("<html") || head.includes("<!doctype html")) {
    throw new Error(`list ${record.id} looks like an HTML error page`);
  }
  if (!looksLikeFilterList(text)) {
    throw new Error(`list ${record.id} does not contain recognizable filter syntax`);
  }
  const header = parseListHeader(text);
  const hostsStyle = text.split(/\r?\n/).some((line) => /^(0\.0\.0\.0|127\.0\.0\.1|::1|::)\s+\S+/.test(line.trim()));
  if (header.version === null && header.title === null && !hostsStyle) {
    throw new Error(`list ${record.id} is missing title and version metadata`);
  }
  return { record, text, meta, header };
}
