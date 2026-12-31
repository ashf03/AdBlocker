// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { readFile } from "node:fs/promises";
import { CATALOG_PATH, type ListCatalog } from "@adblock/lists";

export const OUTPUT_DIR = "var/compiled";

function isCatalog(value: unknown): value is ListCatalog {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Partial<ListCatalog>;
  return typeof record.version === "number" && Array.isArray(record.lists);
}

async function main(): Promise<void> {
  const raw = await readFile(CATALOG_PATH, "utf8");
  const parsed: unknown = JSON.parse(raw);
  if (!isCatalog(parsed)) {
    throw new Error("the list catalog is missing a version or a lists array");
  }
  if (parsed.lists.length === 0) {
    throw new Error("the list catalog has no subscriptions, and compilation refuses to write empty artifacts");
  }
  for (const list of parsed.lists) {
    if (!list.id || !list.sourceUrl || !list.license || !list.attribution) {
      throw new Error(`list ${list.id || "<missing id>"} is missing an identifier, source URL, license, or attribution`);
    }
  }
  process.stdout.write(`catalog ${parsed.version} contains ${parsed.lists.length} lists and is ready for compilation into ${OUTPUT_DIR}\n`);
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "list compilation failed";
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
