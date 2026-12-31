// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { loadPackagedArtifacts } from "../shared/artifacts.js";
import { CONTROL_API_VERSION, NATIVE_HOST_NAME } from "../shared/native.js";
import { DEFAULT_STATE, STORAGE_KEY } from "../shared/state.js";
import { readState, writeState } from "../shared/storage.js";
import { applyContentScripts } from "./injection.js";
import { applyExtensionPolicy, syncNativePolicy } from "./policy.js";
import { enableCompiledRulesets } from "./rulesets.js";
import { LIST_UPDATE_ALARM, refreshListsFromNativeHost, scheduleListUpdates } from "./updates.js";

async function probeNativeHost(): Promise<boolean> {
  try {
    const response = await chrome.runtime.sendNativeMessage(NATIVE_HOST_NAME, {
      version: CONTROL_API_VERSION,
      id: "health",
      command: "health"
    });
    return Boolean(response && typeof response === "object" && "ok" in response && response.ok === true);
  } catch {
    return false;
  }
}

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
  const nativeHostAvailable = await syncNativePolicy(state);
  if (state.nativeHostAvailable !== nativeHostAvailable) {
    await writeState({ ...state, nativeHostAvailable });
  }
}

async function enableBlockedCountBadge(): Promise<void> {
  await chrome.declarativeNetRequest.setExtensionActionOptions({
    displayActionCountAsBadgeText: true
  });
  await chrome.action.setBadgeBackgroundColor({ color: "#9a3412" });
}

async function bootstrap(): Promise<void> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  if (stored[STORAGE_KEY] === undefined) {
    await writeState({ ...DEFAULT_STATE });
  }
  await enableBlockedCountBadge();
  scheduleListUpdates();
  await publishArtifacts();
  const nativeHostAvailable = await probeNativeHost();
  const state = await readState();
  if (state.nativeHostAvailable !== nativeHostAvailable) {
    await writeState({ ...state, nativeHostAvailable });
  }
  await applyCurrentPolicy();
}

chrome.runtime.onInstalled.addListener(() => {
  void bootstrap();
});

chrome.runtime.onStartup.addListener(() => {
  void bootstrap();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === LIST_UPDATE_ALARM) {
    void refreshListsFromNativeHost().then(() => bootstrap());
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && STORAGE_KEY in changes) {
    void applyCurrentPolicy();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && typeof message === "object" && "type" in message) {
    if (message.type === "adblock.refreshNative" || message.type === "adblock.applyPolicy") {
      applyCurrentPolicy()
        .then(() => readState())
        .then((state) => sendResponse({ ok: true, state }))
        .catch((error: unknown) => {
          sendResponse({ ok: false, error: error instanceof Error ? error.message : "policy refresh failed" });
        });
      return true;
    }
  }
  return false;
});
