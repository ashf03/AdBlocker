// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

const LOG_KEY = "adblock.requestLog";

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`missing element ${id}`);
  }
  return element as T;
}

async function render(): Promise<void> {
  const stored = await chrome.storage.local.get(LOG_KEY);
  const entries = Array.isArray(stored[LOG_KEY]) ? stored[LOG_KEY] : [];
  requireElement<HTMLPreElement>("log").textContent = entries.length === 0 ? "No requests have been recorded" : entries.join("\n");
}

requireElement<HTMLButtonElement>("clear").addEventListener("click", () => {
  void chrome.storage.local.set({ [LOG_KEY]: [] }).then(() => render());
});

void render();
