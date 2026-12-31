// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { REQUEST_LOG_KEY, formatRequestLog, type RequestLogEntry } from "../shared/logger.js";

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`missing element ${id}`);
  }
  return element as T;
}

function extensionReady(): boolean {
  return typeof chrome !== "undefined" && typeof chrome.storage !== "undefined";
}

async function render(): Promise<void> {
  if (!extensionReady()) {
    requireElement<HTMLPreElement>("log").textContent = formatRequestLog([]);
    return;
  }
  const stored = await chrome.storage.local.get(REQUEST_LOG_KEY);
  const entries = Array.isArray(stored[REQUEST_LOG_KEY]) ? (stored[REQUEST_LOG_KEY] as RequestLogEntry[]) : [];
  requireElement<HTMLPreElement>("log").textContent = formatRequestLog(entries);
}

requireElement<HTMLButtonElement>("clear").addEventListener("click", () => {
  if (!extensionReady()) {
    return;
  }
  void chrome.runtime.sendMessage({ type: "adblock.clearRequestLog" }).then(() => render());
});

if (extensionReady()) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && REQUEST_LOG_KEY in changes) {
      void render();
    }
  });
}

void render();
