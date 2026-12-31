// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import {
  blockedCountFromBadge,
  blockedCountFromMatches,
  blockedCountLabel,
  protectionSummary
} from "../shared/popup.js";
import { hostCovered, hostFromUrl, normalizeHost } from "../shared/state.js";
import { readState, writeState } from "../shared/storage.js";
import { paintPopup, schedulePopupSketch, watchPopupSketch } from "./sketch.js";

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`missing element ${id}`);
  }
  return element as T;
}

function extensionReady(): boolean {
  return typeof chrome !== "undefined" && typeof chrome.runtime !== "undefined";
}

function setMood(summary: string, enabled: boolean): void {
  if (!enabled) {
    document.body.dataset.mood = "off";
    return;
  }
  if (summary === "This site is on the allowlist") {
    document.body.dataset.mood = "allowlisted";
    return;
  }
  if (summary === "Protection is paused for this page") {
    document.body.dataset.mood = "paused";
    return;
  }
  document.body.dataset.mood = "active";
}

function showTab(tab: "protection" | "settings"): void {
  const protection = tab === "protection";
  requireElement<HTMLElement>("panel-protection").hidden = !protection;
  requireElement<HTMLElement>("panel-settings").hidden = protection;
  requireElement<HTMLButtonElement>("tab-protection").setAttribute("aria-selected", protection ? "true" : "false");
  requireElement<HTMLButtonElement>("tab-settings").setAttribute("aria-selected", protection ? "false" : "true");
  schedulePopupSketch();
}

async function currentTab(): Promise<{ id: number | null; host: string | null }> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  return {
    id: tab?.id ?? null,
    host: tab?.url ? hostFromUrl(tab.url) : null
  };
}

async function allowingDynamicRuleIds(): Promise<Set<number>> {
  const rules = await chrome.declarativeNetRequest.getDynamicRules();
  const ids = new Set<number>();
  for (const rule of rules) {
    if (rule.action.type === "allow" || rule.action.type === "allowAllRequests") {
      ids.add(rule.id);
    }
  }
  return ids;
}

async function blockedCountForTab(tabId: number | null): Promise<number> {
  if (tabId === null) {
    return 0;
  }
  try {
    const matched = await chrome.declarativeNetRequest.getMatchedRules({ tabId });
    return blockedCountFromMatches(matched.rulesMatchedInfo, await allowingDynamicRuleIds());
  } catch {
    const badge = blockedCountFromBadge(await chrome.action.getBadgeText({ tabId }));
    return badge ?? 0;
  }
}

async function renderProtection(): Promise<void> {
  const hostLabel = requireElement<HTMLParagraphElement>("host");
  const statusLabel = requireElement<HTMLParagraphElement>("status");
  const blockedLabel = requireElement<HTMLParagraphElement>("blocked");
  const blockedNumber = requireElement<HTMLParagraphElement>("blocked-number");
  const nativeLabel = requireElement<HTMLParagraphElement>("native");
  const reportLabel = requireElement<HTMLParagraphElement>("report");
  const pauseButton = requireElement<HTMLButtonElement>("pause");
  const toggleButton = requireElement<HTMLButtonElement>("toggle");

  const state = await readState();
  const tab = await currentTab();
  const stored = await chrome.storage.local.get("adblock.compileReport");
  const report = stored["adblock.compileReport"];
  const summary = protectionSummary(state, tab.host);
  const count = await blockedCountForTab(tab.id);
  hostLabel.textContent = tab.host ?? "This page has no host name";
  statusLabel.textContent = summary;
  blockedNumber.textContent = String(count);
  blockedLabel.textContent = blockedCountLabel(count);
  setMood(summary, state.enabled);
  nativeLabel.textContent = state.nativeHostAvailable
    ? "The local network service is reachable"
    : "The local network service is not reachable, and browser protection still runs on its own";
  if (report && typeof report === "object" && report !== null && "acceptedNetwork" in report) {
    const acceptedNetwork = Number((report as { acceptedNetwork: number }).acceptedNetwork);
    const acceptedHostnames = Number((report as { acceptedHostnames?: number }).acceptedHostnames ?? 0);
    reportLabel.textContent = `${acceptedNetwork} network rules and ${acceptedHostnames} DNS hostnames are active`;
  } else {
    reportLabel.textContent = "No compiled list report is available yet";
  }
  pauseButton.textContent = tab.host && hostCovered(tab.host, state.pausedHosts) ? "Resume on this site" : "Pause on this site";
  pauseButton.disabled = tab.host === null || !state.enabled;
  toggleButton.textContent = state.enabled ? "Turn protection off" : "Turn protection on";
}

async function renderSettings(): Promise<void> {
  const state = await readState();
  const list = requireElement<HTMLUListElement>("allow-list");
  list.replaceChildren();
  for (const host of state.allowedHosts) {
    const item = document.createElement("li");
    item.textContent = host;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "ink";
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
    const acceptedNetwork = Number((report as { acceptedNetwork: unknown }).acceptedNetwork);
    const rejectedCount = "rejectedCount" in report ? Number((report as { rejectedCount: unknown }).rejectedCount) : 0;
    const rejectedValue = "rejected" in report ? report.rejected : [];
    const rejected = rejectedCount > 0 ? rejectedCount : Array.isArray(rejectedValue) ? rejectedValue.length : 0;
    requireElement<HTMLParagraphElement>("compile-report").textContent =
      `${acceptedNetwork} network rules are packaged, and ${rejected} lines were rejected during compilation`;
  } else {
    requireElement<HTMLParagraphElement>("compile-report").textContent = "No compiled list report is available yet";
  }
  const attributionList = requireElement<HTMLUListElement>("list-attribution");
  attributionList.replaceChildren();
  const metadata = await chrome.storage.local.get("adblock.listMetadata");
  const lists = Array.isArray(metadata["adblock.listMetadata"]) ? metadata["adblock.listMetadata"] : [];
  for (const entry of lists) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const item = document.createElement("li");
    const title = "title" in entry && typeof entry.title === "string" ? entry.title : "Untitled list";
    const attribution =
      "attribution" in entry && typeof entry.attribution === "string"
        ? entry.attribution
        : "Authors recorded in the compiled attribution file";
    const license = "license" in entry && typeof entry.license === "string" ? entry.license : "See the compiled attribution file";
    item.textContent = `${title}: ${attribution}. License: ${license}`;
    attributionList.appendChild(item);
  }
}

async function render(): Promise<void> {
  await renderProtection();
  await renderSettings();
  paintPopup();
}

function renderPreview(): void {
  requireElement<HTMLParagraphElement>("host").textContent = "example.com";
  requireElement<HTMLParagraphElement>("status").textContent = "Protection is active for this page";
  requireElement<HTMLParagraphElement>("blocked-number").textContent = "12";
  requireElement<HTMLParagraphElement>("blocked").textContent = blockedCountLabel(12);
  requireElement<HTMLParagraphElement>("native").textContent =
    "The local network service is not reachable, and browser protection still runs on its own";
  requireElement<HTMLParagraphElement>("report").textContent = "328000 network rules and 108024 DNS hostnames are active";
  requireElement<HTMLParagraphElement>("compile-report").textContent =
    "328000 network rules are packaged, and 192405 lines were rejected during compilation";
  requireElement<HTMLParagraphElement>("native-status").textContent =
    "The local network service is not reachable, and browser protection still runs on its own";
  document.body.dataset.mood = "active";
  paintPopup();
}

async function togglePause(): Promise<void> {
  const tab = await currentTab();
  if (tab.host === null) {
    return;
  }
  const state = await readState();
  const pausedHosts = hostCovered(tab.host, state.pausedHosts)
    ? state.pausedHosts.filter((value) => !(tab.host === value || tab.host?.endsWith(`.${value}`)))
    : [...state.pausedHosts, normalizeHost(tab.host)];
  await writeState({ ...state, pausedHosts });
  await chrome.runtime.sendMessage({ type: "adblock.applyPolicy" });
  await render();
}

async function toggleEnabled(): Promise<void> {
  const state = await readState();
  await writeState({ ...state, enabled: !state.enabled });
  await chrome.runtime.sendMessage({ type: "adblock.applyPolicy" });
  await render();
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

requireElement<HTMLButtonElement>("tab-protection").addEventListener("click", () => {
  showTab("protection");
});
requireElement<HTMLButtonElement>("tab-settings").addEventListener("click", () => {
  showTab("settings");
});
requireElement<HTMLButtonElement>("pause").addEventListener("click", () => {
  if (extensionReady()) {
    void togglePause();
  }
});
requireElement<HTMLButtonElement>("toggle").addEventListener("click", () => {
  if (extensionReady()) {
    void toggleEnabled();
  }
});
requireElement<HTMLFormElement>("allow-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!extensionReady()) {
    return;
  }
  const input = requireElement<HTMLInputElement>("allow-host");
  void addAllowed(input.value).then(() => {
    input.value = "";
  });
});
requireElement<HTMLButtonElement>("save-filters").addEventListener("click", () => {
  if (extensionReady()) {
    void saveFilters();
  }
});

watchPopupSketch();
void document.fonts.ready.then(() => {
  schedulePopupSketch();
});

if (extensionReady()) {
  void chrome.runtime.sendMessage({ type: "adblock.refreshNative" }).finally(() => {
    void render();
  });
} else {
  renderPreview();
}
