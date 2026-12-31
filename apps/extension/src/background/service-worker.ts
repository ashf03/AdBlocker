// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { applyExtensionPolicy, syncNativePolicy } from "./policy.js";
import { loadPackagedArtifacts } from "../shared/artifacts.js";
import { CONTROL_API_VERSION, NATIVE_HOST_NAME } from "../shared/native.js";
import { DEFAULT_STATE, STORAGE_KEY } from "../shared/state.js";
import { readState, writeState } from "../shared/storage.js";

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
  await chrome.storage.local.set({
    "adblock.cosmeticCss": artifacts.css,
    "adblock.cosmetics": artifacts.cosmetics,
    "adblock.compileReport": artifacts.manifest.report,
    "adblock.listMetadata": artifacts.manifest.lists ?? [],
    "adblock.artifactGeneratedAt": artifacts.manifest.generatedAt,
    "adblock.compiledDynamicRules": artifacts.dynamicRules
  });
  return artifacts.dynamicRules;
}

async function compiledDynamicRules(): Promise<chrome.declarativeNetRequest.Rule[]> {
  const stored = await chrome.storage.local.get("adblock.compiledDynamicRules");
  return Array.isArray(stored["adblock.compiledDynamicRules"])
    ? (stored["adblock.compiledDynamicRules"] as chrome.declarativeNetRequest.Rule[])
    : [];
}

async function applyCurrentPolicy(): Promise<void> {
  const state = await readState();
  await applyExtensionPolicy(state, await compiledDynamicRules());
  const nativeHostAvailable = await syncNativePolicy(state);
  if (state.nativeHostAvailable !== nativeHostAvailable) {
    await writeState({ ...state, nativeHostAvailable });
  }
}

async function bootstrap(): Promise<void> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  if (stored[STORAGE_KEY] === undefined) {
    await writeState({ ...DEFAULT_STATE });
  }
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
