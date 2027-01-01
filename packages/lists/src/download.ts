// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DOWNLOAD_CACHE_DIR, type DownloadMeta, type ListRecord } from "./model.js";
import { resolveRepoPath } from "./paths.js";
import { sha256Hex, verifyDownloadedList } from "./verify.js";

async function readCached(record: ListRecord, cacheDir: string): Promise<{ text: string; meta: DownloadMeta } | null> {
  try {
    const text = await readFile(join(cacheDir, `${record.id}.txt`), "utf8");
    const meta = JSON.parse(await readFile(join(cacheDir, `${record.id}.json`), "utf8")) as DownloadMeta;
    verifyDownloadedList(record, text, meta);
    return { text, meta };
  } catch {
    return null;
  }
}

function isFresh(meta: DownloadMeta, updateHours: number, now: number): boolean {
  const fetched = Date.parse(meta.fetchedAt);
  if (Number.isNaN(fetched)) {
    return false;
  }
  return now - fetched < updateHours * 60 * 60 * 1000;
}

export async function downloadList(
  record: ListRecord,
  cacheDir = DOWNLOAD_CACHE_DIR,
  options: { force?: boolean; now?: number } = {}
): Promise<{ text: string; meta: DownloadMeta }> {
  const resolvedCache = resolveRepoPath(cacheDir);
  const stagingDir = join(resolvedCache, "staging");
  assertSecureListURL(record.sourceUrl, record.id);

  const cached = await readCached(record, resolvedCache);
  if (!options.force && cached && isFresh(cached.meta, record.updateHours, options.now ?? Date.now())) {
    return cached;
  }

  const headers: Record<string, string> = {
    Accept: "text/plain,*/*;q=0.1",
    "User-Agent": "Adblock list updater"
  };
  if (cached?.meta.etag) {
    headers["If-None-Match"] = cached.meta.etag;
  }

  const response = await fetch(record.sourceUrl, {
    redirect: "follow",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers,
    signal: AbortSignal.timeout(60000)
  });
  assertSecureListURL(response.url, record.id);

  if (response.status === 304 && cached) {
    const refreshed: DownloadMeta = { ...cached.meta, fetchedAt: new Date(options.now ?? Date.now()).toISOString() };
    await writeFile(join(resolvedCache, `${record.id}.json`), `${JSON.stringify(refreshed, null, 2)}\n`, "utf8");
    return { text: cached.text, meta: refreshed };
  }

  if (!response.ok) {
    throw new Error(`list ${record.id} download failed with HTTP ${response.status}`);
  }

  const text = await response.text();
  const declaredLength = response.headers.get("content-length");
  if (declaredLength !== null && Number(declaredLength) !== Buffer.byteLength(text, "utf8") && response.headers.get("content-encoding") === null) {
    throw new Error(`list ${record.id} download was truncated relative to Content-Length`);
  }

  const meta: DownloadMeta = {
    id: record.id,
    sourceUrl: record.sourceUrl,
    sha256: sha256Hex(text),
    bytes: Buffer.byteLength(text, "utf8"),
    fetchedAt: new Date(options.now ?? Date.now()).toISOString(),
    etag: response.headers.get("etag")
  };

  verifyDownloadedList(record, text, meta);

  await mkdir(stagingDir, { recursive: true });
  const stagingText = join(stagingDir, `${record.id}.txt`);
  const stagingMeta = join(stagingDir, `${record.id}.json`);
  await writeFile(stagingText, text, "utf8");
  await writeFile(stagingMeta, `${JSON.stringify(meta, null, 2)}\n`, "utf8");
  await mkdir(resolvedCache, { recursive: true });
  await rename(stagingText, join(resolvedCache, `${record.id}.txt`));
  await rename(stagingMeta, join(resolvedCache, `${record.id}.json`));
  await rm(stagingDir, { recursive: true, force: true });
  return { text, meta };
}

export function assertSecureListURL(url: string, listId: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`list ${listId} must be downloaded over HTTPS`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`list ${listId} must be downloaded over HTTPS`);
  }
}
