// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { loadPackagedArtifacts } from "../shared/artifacts.js";
import { cosmeticFilterFor } from "../shared/picker.js";
import { DEFAULT_STATE, STORAGE_KEY, hostFromUrl } from "../shared/state.js";
import { readState, writeState } from "../shared/storage.js";
import { applyContentScripts } from "./injection.js";
import { clearRequestLog, startRequestLogger, syncRequestLogFlag } from "./logger.js";
import { applyExtensionPolicy } from "./policy.js";
import { enableCompiledRulesets } from "./rulesets.js";

async function publishArtifacts(): Promise<chrome.declarativeNetRequest.Rule[]> {
  const artifacts = await loadPackagedArtifacts();
  const rulesets = await enableCompiledRulesets(artifacts.manifest.staticRulesets ?? []);
  await chrome.storage.local.set({
    "adblock.compileReport": artifacts.manifest.report,
    "adblock.listMetadata": artifacts.manifest.lists ?? [],
    "adblock.artifactGeneratedAt": artifacts.manifest.generatedAt,
    "adblock.enabledRulesets": rulesets
  });
  return artifacts.dynamicRules;
}

async function compiledDynamicRules(): Promise<chrome.declarativeNetRequest.Rule[]> {
  try {
    const artifacts = await loadPackagedArtifacts();
    return artifacts.dynamicRules;
  } catch {
    return [];
  }
}

async function applyCurrentPolicy(): Promise<void> {
  const state = await readState();
  await applyExtensionPolicy(state, await compiledDynamicRules());
  await applyContentScripts(state);
  await syncRequestLogFlag();
}

async function enableBlockedCountBadge(): Promise<void> {
  await chrome.declarativeNetRequest.setExtensionActionOptions({
    displayActionCountAsBadgeText: true
  });
  await chrome.action.setBadgeBackgroundColor({ color: "#9a3412" });
}

async function currentTabId(): Promise<number | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0]?.id ?? null;
}

async function startPicker(): Promise<{ ok: boolean; error?: string }> {
  const tabId = await currentTabId();
  if (tabId === null) {
    return { ok: false, error: "No active tab is available for the element picker" };
  }
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tabs[0]?.url ?? "";
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    return { ok: false, error: "The element picker can run only on http and https pages" };
  }
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["dist/content/picker.js"]
  });
  return { ok: true };
}

async function savePickedFilter(host: string, selector: string): Promise<void> {
  const filter = cosmeticFilterFor(host, selector);
  if (filter === null) {
    return;
  }
  const state = await readState();
  if (!state.customFilters.includes(filter)) {
    await writeState({ ...state, customFilters: [...state.customFilters, filter] });
  }
  await applyCurrentPolicy();
}

async function bootstrap(): Promise<void> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  if (stored[STORAGE_KEY] === undefined) {
    await writeState({ ...DEFAULT_STATE });
  }
  await enableBlockedCountBadge();
  await publishArtifacts();
  await applyCurrentPolicy();
}

startRequestLogger();

chrome.runtime.onInstalled.addListener(() => {
  void bootstrap();
});

chrome.runtime.onStartup.addListener(() => {
  void bootstrap();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && STORAGE_KEY in changes) {
    void applyCurrentPolicy();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && typeof message === "object" && "type" in message) {
    if (message.type === "adblock.applyPolicy") {
      applyCurrentPolicy()
        .then(() => readState())
        .then((state) => sendResponse({ ok: true, state }))
        .catch((error: unknown) => {
          sendResponse({ ok: false, error: error instanceof Error ? error.message : "policy refresh failed" });
        });
      return true;
    }
    if (message.type === "adblock.startPicker") {
      startPicker()
        .then((result) => sendResponse(result))
        .catch((error: unknown) => {
          sendResponse({ ok: false, error: error instanceof Error ? error.message : "element picker failed" });
        });
      return true;
    }
    if (message.type === "adblock.pickerResult" && "selector" in message) {
      const host =
        "host" in message && typeof message.host === "string" && message.host !== ""
          ? message.host
          : sender.tab?.url
            ? hostFromUrl(sender.tab.url) ?? ""
            : "";
      void savePickedFilter(host, String(message.selector)).then(() => sendResponse({ ok: true }));
      return true;
    }
    if (message.type === "adblock.clearRequestLog") {
      void clearRequestLog().then(() => sendResponse({ ok: true }));
      return true;
    }
  }
  return false;
});
