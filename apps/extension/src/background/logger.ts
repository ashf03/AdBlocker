// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import {
  REQUEST_LOG_KEY,
  appendRequestLog,
  markRequestBlocked,
  type RequestLogEntry
} from "../shared/logger.js";
import { readState } from "../shared/storage.js";

let recording = false;
let writeQueue = Promise.resolve();

async function readLog(): Promise<RequestLogEntry[]> {
  const stored = await chrome.storage.local.get(REQUEST_LOG_KEY);
  return Array.isArray(stored[REQUEST_LOG_KEY]) ? (stored[REQUEST_LOG_KEY] as RequestLogEntry[]) : [];
}

function enqueue(task: () => Promise<void>): void {
  writeQueue = writeQueue.then(task, task);
}

export async function syncRequestLogFlag(): Promise<void> {
  recording = (await readState()).requestLogEnabled;
}

export function startRequestLogger(): void {
  chrome.webRequest.onBeforeRequest.addListener(
    (details) => {
      if (!recording || details.url.startsWith("chrome-extension://") || details.url.startsWith("chrome://")) {
        return;
      }
      enqueue(async () => {
        const entries = appendRequestLog(await readLog(), {
          time: Date.now(),
          tabId: details.tabId,
          url: details.url,
          type: details.type,
          blocked: false
        });
        await chrome.storage.local.set({ [REQUEST_LOG_KEY]: entries });
      });
    },
    { urls: ["<all_urls>"] }
  );

  chrome.webRequest.onErrorOccurred.addListener(
    (details) => {
      if (!recording || !details.error.includes("BLOCKED_BY_CLIENT")) {
        return;
      }
      enqueue(async () => {
        const entries = markRequestBlocked(await readLog(), details.url, details.tabId);
        await chrome.storage.local.set({ [REQUEST_LOG_KEY]: entries });
      });
    },
    { urls: ["<all_urls>"] }
  );
}

export async function clearRequestLog(): Promise<void> {
  await chrome.storage.local.set({ [REQUEST_LOG_KEY]: [] });
}
