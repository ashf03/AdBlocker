// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { CONTROL_API_VERSION, NATIVE_HOST_NAME } from "../shared/native.js";
import { readState, writeState } from "../shared/storage.js";
import { DEFAULT_STATE } from "../shared/state.js";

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

async function refreshNativeAvailability(): Promise<void> {
  const state = await readState();
  const nativeHostAvailable = await probeNativeHost();
  if (state.nativeHostAvailable !== nativeHostAvailable) {
    await writeState({ ...state, nativeHostAvailable });
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get("adblock.state");
  if (stored["adblock.state"] === undefined) {
    await writeState({ ...DEFAULT_STATE });
  }
  await refreshNativeAvailability();
});

chrome.runtime.onStartup.addListener(async () => {
  await refreshNativeAvailability();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && typeof message === "object" && message.type === "adblock.refreshNative") {
    refreshNativeAvailability()
      .then(() => readState())
      .then((state) => sendResponse({ ok: true, state }))
      .catch((error: unknown) => {
        sendResponse({ ok: false, error: error instanceof Error ? error.message : "native refresh failed" });
      });
    return true;
  }
  return false;
});
