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

export function hostCovered(host: string, listed: string[]): boolean {
  return listed.some((entry) => host === entry || host.endsWith(`.${entry}`));
}

export function isPaused(state: AdblockState, host: string | null): boolean {
  if (!state.enabled) {
    return true;
  }
  if (host === null) {
    return false;
  }
  return hostCovered(host, state.pausedHosts) || hostCovered(host, state.allowedHosts);
}

export function exceptionHosts(state: AdblockState): string[] {
  const hosts: string[] = [];
  const seen = new Set<string>();
  for (const host of [...state.pausedHosts, ...state.allowedHosts]) {
    const normalized = normalizeHost(host);
    if (normalized === "" || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    hosts.push(normalized);
  }
  return hosts;
}
