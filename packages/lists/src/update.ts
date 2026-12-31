// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCatalog } from "./catalog.js";
import { downloadList } from "./download.js";
import { CATALOG_PATH, DOWNLOAD_CACHE_DIR, type ListCatalog, type ListRecord, type VerifiedList } from "./model.js";

export function listEnabledForUpdate(record: ListRecord, enabledIds?: string[]): boolean {
  if (enabledIds !== undefined) {
    return enabledIds.includes(record.id);
  }
  return record.defaultEnabled;
}
import { resolveRepoPath } from "./paths.js";
import { verifyDownloadedList } from "./verify.js";

export async function loadCatalog(path = CATALOG_PATH): Promise<ListCatalog> {
  return parseCatalog(JSON.parse(await readFile(resolveRepoPath(path), "utf8")));
}

export async function downloadAndVerifyCatalog(
  catalog: ListCatalog,
  cacheDir = DOWNLOAD_CACHE_DIR,
  options: { force?: boolean; now?: number; enabledIds?: string[] } = {}
): Promise<VerifiedList[]> {
  const verified: VerifiedList[] = [];
  const resolvedCache = resolveRepoPath(cacheDir);
  for (const record of catalog.lists) {
    if (!listEnabledForUpdate(record, options.enabledIds)) {
      continue;
    }
    const downloaded = await downloadList(record, resolvedCache, options);
    verified.push(verifyDownloadedList(record, downloaded.text, downloaded.meta));
  }
  if (verified.length === 0) {
    throw new Error("the catalog has no enabled lists to update");
  }
  return verified;
}

export async function readVerifiedCache(recordId: string, cacheDir = DOWNLOAD_CACHE_DIR): Promise<{ text: string; meta: unknown }> {
  const resolvedCache = resolveRepoPath(cacheDir);
  const text = await readFile(join(resolvedCache, `${recordId}.txt`), "utf8");
  const meta = JSON.parse(await readFile(join(resolvedCache, `${recordId}.json`), "utf8"));
  return { text, meta };
}
