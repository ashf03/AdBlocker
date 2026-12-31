// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export const STORAGE_KEY = "adblock.state";

export type AdblockState = {
  enabled: boolean;
  pausedHosts: string[];
  allowedHosts: string[];
  customFilters: string[];
  nativeHostAvailable: boolean;
};

export const DEFAULT_STATE: AdblockState = {
  enabled: true,
  pausedHosts: [],
  allowedHosts: [],
  customFilters: [],
  nativeHostAvailable: false
};

export function normalizeHost(value: string): string {
  return value.trim().toLowerCase().replace(/\.$/, "");
}

export function hostFromUrl(url: string): string | null {
  try {
    return normalizeHost(new URL(url).hostname);
  } catch {
    return null;
  }
}

export function isPaused(state: AdblockState, host: string | null): boolean {
  if (!state.enabled) {
    return true;
  }
  if (host === null) {
    return false;
  }
  return state.pausedHosts.includes(host) || state.allowedHosts.includes(host);
}
