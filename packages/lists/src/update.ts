// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCatalog } from "./catalog.js";
import { downloadList } from "./download.js";
import { CATALOG_PATH, DOWNLOAD_CACHE_DIR, type ListCatalog, type VerifiedList } from "./model.js";
import { verifyDownloadedList } from "./verify.js";

export async function loadCatalog(path = CATALOG_PATH): Promise<ListCatalog> {
  return parseCatalog(JSON.parse(await readFile(path, "utf8")));
}

export async function downloadAndVerifyCatalog(catalog: ListCatalog, cacheDir = DOWNLOAD_CACHE_DIR): Promise<VerifiedList[]> {
  const verified: VerifiedList[] = [];
  for (const record of catalog.lists) {
    if (!record.defaultEnabled) {
      continue;
    }
    const downloaded = await downloadList(record, cacheDir);
    verified.push(verifyDownloadedList(record, downloaded.text, downloaded.meta));
  }
  return verified;
}

export async function readVerifiedCache(recordId: string, cacheDir = DOWNLOAD_CACHE_DIR): Promise<{ text: string; meta: unknown }> {
  const text = await readFile(join(cacheDir, `${recordId}.txt`), "utf8");
  const meta = JSON.parse(await readFile(join(cacheDir, `${recordId}.json`), "utf8"));
  return { text, meta };
}
