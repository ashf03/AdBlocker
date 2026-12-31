// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { normalizeHost } from "../shared/state.js";
import { readState, writeState } from "../shared/storage.js";

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`missing element ${id}`);
  }
  return element as T;
}

async function render(): Promise<void> {
  const state = await readState();
  const list = requireElement<HTMLUListElement>("allow-list");
  list.replaceChildren();
  for (const host of state.allowedHosts) {
    const item = document.createElement("li");
    item.textContent = host;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      void removeAllowed(host);
    });
    item.appendChild(remove);
    list.appendChild(item);
  }
  requireElement<HTMLTextAreaElement>("custom-filters").value = state.customFilters.join("\n");
  requireElement<HTMLParagraphElement>("native-status").textContent = state.nativeHostAvailable
    ? "The local network service is reachable"
    : "The local network service is not reachable, and browser protection still runs on its own";
  const stored = await chrome.storage.local.get("adblock.compileReport");
  const report = stored["adblock.compileReport"];
  if (report && typeof report === "object" && report !== null && "acceptedNetwork" in report) {
    const acceptedNetwork = Number((report as { acceptedNetwork: number }).acceptedNetwork);
    const rejected = Array.isArray((report as { rejected?: unknown[] }).rejected)
      ? (report as { rejected: unknown[] }).rejected.length
      : 0;
    requireElement<HTMLParagraphElement>("compile-report").textContent =
      `${acceptedNetwork} network rules are packaged, and ${rejected} lines were rejected during compilation`;
  } else {
    requireElement<HTMLParagraphElement>("compile-report").textContent = "No compiled list report is available yet";
  }
}

async function addAllowed(raw: string): Promise<void> {
  const host = normalizeHost(raw);
  if (host === "") {
    return;
  }
  const state = await readState();
  if (!state.allowedHosts.includes(host)) {
    await writeState({ ...state, allowedHosts: [...state.allowedHosts, host] });
  }
  await chrome.runtime.sendMessage({ type: "adblock.applyPolicy" });
  await render();
}

async function removeAllowed(host: string): Promise<void> {
  const state = await readState();
  await writeState({ ...state, allowedHosts: state.allowedHosts.filter((value) => value !== host) });
  await chrome.runtime.sendMessage({ type: "adblock.applyPolicy" });
  await render();
}

async function saveFilters(): Promise<void> {
  const state = await readState();
  const customFilters = requireElement<HTMLTextAreaElement>("custom-filters")
    .value.split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  await writeState({ ...state, customFilters });
  await chrome.runtime.sendMessage({ type: "adblock.applyPolicy" });
  await render();
}

requireElement<HTMLFormElement>("allow-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = requireElement<HTMLInputElement>("allow-host");
  void addAllowed(input.value).then(() => {
    input.value = "";
  });
});
requireElement<HTMLButtonElement>("save-filters").addEventListener("click", () => {
  void saveFilters();
});

void chrome.runtime.sendMessage({ type: "adblock.refreshNative" }).finally(() => {
  void render();
});
