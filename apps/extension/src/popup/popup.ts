// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import {
  blockedCountFromBadge,
  blockedCountFromMatches,
  blockedCountLabel,
  protectionSummary
} from "../shared/popup.js";
import { loadPackagedCatalog, resolveEnabledListIds } from "../shared/lists.js";
import { nativeStatusLabel } from "../shared/native.js";
import { hostCovered, hostFromUrl, normalizeCadenceHours, normalizeHost } from "../shared/state.js";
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
  nativeLabel.textContent = await nativeStatusText(state.nativeHostAvailable, state.dnsReady);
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
  requireElement<HTMLParagraphElement>("native-status").textContent = await nativeStatusText(
    state.nativeHostAvailable,
    state.dnsReady
  );
  const nativeAbsent = !state.nativeHostAvailable;
  requireElement<HTMLButtonElement>("refresh-lists").disabled = nativeAbsent;
  requireElement<HTMLButtonElement>("toggle-query-log").disabled = nativeAbsent;
  requireElement<HTMLButtonElement>("clear-query-log").disabled = nativeAbsent;
  requireElement<HTMLButtonElement>("toggle-log").textContent = state.requestLogEnabled
    ? "Turn request logging off"
    : "Turn request logging on";
  await renderQueryLog();
  requireElement<HTMLSelectElement>("update-cadence").value = String(state.updateCadenceHours);
  const subscriptionList = requireElement<HTMLUListElement>("list-subscriptions");
  subscriptionList.replaceChildren();
  try {
    const catalog = await loadPackagedCatalog();
    const enabled = new Set(resolveEnabledListIds(catalog, state.enabledListIds));
    for (const list of catalog.lists) {
      const item = document.createElement("li");
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = enabled.has(list.id);
      box.addEventListener("change", () => {
        void toggleSubscription(list.id, box.checked);
      });
      label.append(box, document.createTextNode(`${list.title} (${list.category})`));
      item.appendChild(label);
      subscriptionList.appendChild(item);
    }
  } catch {
    const item = document.createElement("li");
    item.textContent = "The packaged list catalog is not available yet";
    subscriptionList.appendChild(item);
  }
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
  requireElement<HTMLParagraphElement>("native").textContent = nativeStatusLabel(false, false);
  requireElement<HTMLParagraphElement>("report").textContent = "328000 network rules and 108024 DNS hostnames are active";
  requireElement<HTMLParagraphElement>("compile-report").textContent =
    "328000 network rules are packaged, and 192405 lines were rejected during compilation";
  requireElement<HTMLParagraphElement>("native-status").textContent = nativeStatusLabel(false, false);
  requireElement<HTMLButtonElement>("toggle-query-log").textContent = "Turn DNS query logging on";
  requireElement<HTMLPreElement>("query-log").textContent = "The local network service is not reachable, so the DNS query log cannot be read";
  requireElement<HTMLButtonElement>("refresh-lists").disabled = true;
  requireElement<HTMLButtonElement>("toggle-query-log").disabled = true;
  requireElement<HTMLButtonElement>("clear-query-log").disabled = true;
  document.body.dataset.mood = "active";
  requireElement<HTMLSelectElement>("update-cadence").value = "12";
  const subscriptionList = requireElement<HTMLUListElement>("list-subscriptions");
  subscriptionList.replaceChildren();
  for (const title of ["EasyList (advertising)", "EasyPrivacy (privacy)", "IndianList (regional)"]) {
    const item = document.createElement("li");
    item.textContent = title;
    subscriptionList.appendChild(item);
  }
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

async function toggleSubscription(id: string, enabled: boolean): Promise<void> {
  const state = await readState();
  const catalog = await loadPackagedCatalog();
  const current = new Set(resolveEnabledListIds(catalog, state.enabledListIds));
  if (enabled) {
    current.add(id);
  } else {
    current.delete(id);
  }
  await writeState({ ...state, enabledListIds: catalog.lists.map((list) => list.id).filter((listId) => current.has(listId)) });
  await render();
}

async function saveCadence(): Promise<void> {
  const state = await readState();
  const updateCadenceHours = normalizeCadenceHours(Number(requireElement<HTMLSelectElement>("update-cadence").value));
  await writeState({ ...state, updateCadenceHours });
  await chrome.runtime.sendMessage({ type: "adblock.refreshLists" });
  await render();
}

async function refreshLists(): Promise<void> {
  const status = requireElement<HTMLParagraphElement>("refresh-status");
  status.textContent = "Asking the local network service to refresh subscriptions";
  const response = (await chrome.runtime.sendMessage({ type: "adblock.refreshLists" })) as
    | { ok?: boolean; generatedAt?: string }
    | undefined;
  const stored = await chrome.storage.local.get("adblock.needsExtensionReload");
  if (response?.ok && stored["adblock.needsExtensionReload"] === true) {
    status.textContent =
      "The local network service refreshed the compiled lists. Reload the unpacked extension so the browser ruleset matches DNS.";
    return;
  }
  status.textContent = response?.ok
    ? "The local network service accepted the refresh request, and DNS now uses the updated hostname set"
    : "The packaged lists stay in force because the local network service is not reachable";
}

async function startPicker(): Promise<void> {
  const status = requireElement<HTMLParagraphElement>("picker-status");
  const response = (await chrome.runtime.sendMessage({ type: "adblock.startPicker" })) as
    | { ok?: boolean; error?: string }
    | undefined;
  status.textContent = response?.ok
    ? "Click an element on the page to hide it, or press Escape to cancel"
    : (response?.error ?? "The element picker could not start on this page");
}

async function openLogger(): Promise<void> {
  await chrome.tabs.create({ url: chrome.runtime.getURL("src/logger/logger.html") });
}

async function nativeStatusText(available: boolean, dnsReady: boolean): Promise<string> {
  if (!available) {
    return nativeStatusLabel(false, false);
  }
  const stats = (await chrome.runtime.sendMessage({ type: "adblock.nativeStats" })) as
    | { ok?: boolean; payload?: { blocked?: unknown; allowed?: unknown } }
    | undefined;
  const counts: { blocked?: number; allowed?: number } = {};
  if (typeof stats?.payload?.blocked === "number") {
    counts.blocked = stats.payload.blocked;
  }
  if (typeof stats?.payload?.allowed === "number") {
    counts.allowed = stats.payload.allowed;
  }
  return nativeStatusLabel(true, dnsReady, counts);
}

function formatQueryLog(payload: Record<string, unknown> | undefined): string {
  const entries = Array.isArray(payload?.entries) ? payload.entries : [];
  if (entries.length === 0) {
    return "No DNS queries have been recorded";
  }
  return entries
    .slice()
    .reverse()
    .map((entry) => {
      if (!entry || typeof entry !== "object") {
        return "";
      }
      const record = entry as { name?: unknown; blocked?: unknown; reason?: unknown };
      const name = typeof record.name === "string" ? record.name : "unknown name";
      const reason = typeof record.reason === "string" ? record.reason : "recorded";
      return `${record.blocked === true ? "blocked" : "allowed"} ${name} (${reason})`;
    })
    .filter((line) => line !== "")
    .join("\n");
}

async function renderQueryLog(): Promise<void> {
  const toggle = requireElement<HTMLButtonElement>("toggle-query-log");
  const log = requireElement<HTMLPreElement>("query-log");
  const response = (await chrome.runtime.sendMessage({ type: "adblock.queryLog" })) as
    | { ok?: boolean; payload?: Record<string, unknown> }
    | undefined;
  if (!response?.ok) {
    toggle.textContent = "Turn DNS query logging on";
    log.textContent = "The local network service is not reachable, so the DNS query log cannot be read";
    return;
  }
  const enabled = response.payload?.enabled === true;
  toggle.textContent = enabled ? "Turn DNS query logging off" : "Turn DNS query logging on";
  log.textContent = formatQueryLog(response.payload);
}

async function toggleQueryLog(): Promise<void> {
  const current = (await chrome.runtime.sendMessage({ type: "adblock.queryLog" })) as
    | { ok?: boolean; payload?: Record<string, unknown> }
    | undefined;
  const enabled = current?.payload?.enabled === true;
  await chrome.runtime.sendMessage({ type: "adblock.setQueryLog", enabled: !enabled });
  await render();
}

async function clearQueryLog(): Promise<void> {
  await chrome.runtime.sendMessage({ type: "adblock.clearQueryLog" });
  await render();
}

async function toggleRequestLog(): Promise<void> {
  const state = await readState();
  await writeState({ ...state, requestLogEnabled: !state.requestLogEnabled });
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
requireElement<HTMLButtonElement>("pick-element").addEventListener("click", () => {
  if (extensionReady()) {
    void startPicker();
  }
});
requireElement<HTMLButtonElement>("open-logger").addEventListener("click", () => {
  if (extensionReady()) {
    void openLogger();
  }
});
requireElement<HTMLButtonElement>("toggle-log").addEventListener("click", () => {
  if (extensionReady()) {
    void toggleRequestLog();
  }
});
requireElement<HTMLButtonElement>("toggle-query-log").addEventListener("click", () => {
  if (extensionReady()) {
    void toggleQueryLog();
  }
});
requireElement<HTMLButtonElement>("clear-query-log").addEventListener("click", () => {
  if (extensionReady()) {
    void clearQueryLog();
  }
});
requireElement<HTMLButtonElement>("refresh-lists").addEventListener("click", () => {
  if (extensionReady()) {
    void refreshLists();
  }
});
requireElement<HTMLSelectElement>("update-cadence").addEventListener("change", () => {
  if (extensionReady()) {
    void saveCadence();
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
