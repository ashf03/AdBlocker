// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import type { ListCatalog, ListRecord } from "./model.js";

export function parseCatalog(value: unknown): ListCatalog {
  if (typeof value !== "object" || value === null) {
    throw new Error("the list catalog is not an object");
  }
  const record = value as Partial<ListCatalog>;
  if (typeof record.version !== "number" || !Array.isArray(record.lists)) {
    throw new Error("the list catalog is missing a version or a lists array");
  }
  for (const list of record.lists) {
    assertListRecord(list);
  }
  return { version: record.version, lists: record.lists };
}

function assertListRecord(value: unknown): asserts value is ListRecord {
  if (typeof value !== "object" || value === null) {
    throw new Error("a catalog list entry is not an object");
  }
  const list = value as Partial<ListRecord>;
  if (!list.id || !list.title || !list.sourceUrl || !list.license || !list.attribution) {
    throw new Error(`list ${list.id || "<missing id>"} is missing an identifier, title, source URL, license, or attribution`);
  }
  if (!list.sourceUrl.startsWith("https://")) {
    throw new Error(`list ${list.id} must be downloaded over HTTPS`);
  }
}
