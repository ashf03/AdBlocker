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
  if (!list.id || !list.title || !list.sourceUrl || !list.homepageUrl || !list.license || !list.licenseUrl || !list.attribution || !list.category) {
    throw new Error(`list ${list.id || "<missing id>"} is missing catalog identity, source, license, or attribution fields`);
  }
  if (!list.sourceUrl.startsWith("https://") || !list.homepageUrl.startsWith("https://") || !list.licenseUrl.startsWith("https://")) {
    throw new Error(`list ${list.id} must use HTTPS for its source, homepage, and license URLs`);
  }
  if (typeof list.updateHours !== "number" || list.updateHours <= 0) {
    throw new Error(`list ${list.id} is missing a positive update cadence`);
  }
  if (typeof list.minBytes !== "number" || list.minBytes <= 0) {
    throw new Error(`list ${list.id} is missing a minimum payload size`);
  }
  if (list.redistribution !== "separate-license") {
    throw new Error(`list ${list.id} must ship as a separately licensed artifact`);
  }
  if (typeof list.defaultEnabled !== "boolean") {
    throw new Error(`list ${list.id} is missing a default enabled flag`);
  }
}
