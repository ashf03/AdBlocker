// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { DEFAULT_STATE, STORAGE_KEY, normalizeCadenceHours, type AdblockState } from "./state.js";

export async function readState(): Promise<AdblockState> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const value = stored[STORAGE_KEY];
  if (value === undefined || typeof value !== "object" || value === null) {
    return { ...DEFAULT_STATE };
  }
  const record = value as Partial<AdblockState>;
  return {
    enabled: record.enabled ?? DEFAULT_STATE.enabled,
    pausedHosts: record.pausedHosts ?? DEFAULT_STATE.pausedHosts,
    allowedHosts: record.allowedHosts ?? DEFAULT_STATE.allowedHosts,
    customFilters: record.customFilters ?? DEFAULT_STATE.customFilters,
    nativeHostAvailable: record.nativeHostAvailable ?? DEFAULT_STATE.nativeHostAvailable,
    dnsReady: record.dnsReady ?? DEFAULT_STATE.dnsReady,
    enabledListIds: Array.isArray(record.enabledListIds) ? record.enabledListIds.filter((id) => typeof id === "string") : DEFAULT_STATE.enabledListIds,
    updateCadenceHours: normalizeCadenceHours(record.updateCadenceHours),
    requestLogEnabled: record.requestLogEnabled ?? DEFAULT_STATE.requestLogEnabled
  };
}

export async function writeState(state: AdblockState): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}
