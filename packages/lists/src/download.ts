// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DOWNLOAD_CACHE_DIR, type DownloadMeta, type ListRecord } from "./model.js";
import { resolveRepoPath } from "./paths.js";
import { sha256Hex } from "./verify.js";

export async function downloadList(record: ListRecord, cacheDir = DOWNLOAD_CACHE_DIR): Promise<{ text: string; meta: DownloadMeta }> {
  const resolvedCache = resolveRepoPath(cacheDir);
  if (!record.sourceUrl.startsWith("https://")) {
    throw new Error(`list ${record.id} must be downloaded over HTTPS`);
  }
  const response = await fetch(record.sourceUrl, {
    redirect: "follow",
    headers: { Accept: "text/plain,*/*;q=0.1" }
  });
  if (!response.ok) {
    throw new Error(`list ${record.id} download failed with HTTP ${response.status}`);
  }
  const text = await response.text();
  const meta: DownloadMeta = {
    id: record.id,
    sourceUrl: record.sourceUrl,
    sha256: sha256Hex(text),
    bytes: Buffer.byteLength(text, "utf8"),
    fetchedAt: new Date().toISOString(),
    etag: response.headers.get("etag")
  };
  await mkdir(resolvedCache, { recursive: true });
  await writeFile(join(resolvedCache, `${record.id}.txt`), text, "utf8");
  await writeFile(join(resolvedCache, `${record.id}.json`), `${JSON.stringify(meta, null, 2)}\n`, "utf8");
  return { text, meta };
}
