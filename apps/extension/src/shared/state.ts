// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export const STORAGE_KEY = "adblock.state";

export const UPDATE_CADENCE_HOURS = [6, 12, 24, 48] as const;
export type UpdateCadenceHours = (typeof UPDATE_CADENCE_HOURS)[number];

export type AdblockState = {
  enabled: boolean;
  pausedHosts: string[];
  allowedHosts: string[];
  customFilters: string[];
  nativeHostAvailable: boolean;
  dnsReady: boolean;
  enabledListIds: string[];
  updateCadenceHours: UpdateCadenceHours;
  requestLogEnabled: boolean;
};

export const DEFAULT_STATE: AdblockState = {
  enabled: true,
  pausedHosts: [],
  allowedHosts: [],
  customFilters: [],
  nativeHostAvailable: false,
  dnsReady: false,
  enabledListIds: [],
  updateCadenceHours: 12,
  requestLogEnabled: false
};

export function normalizeCadenceHours(value: unknown): UpdateCadenceHours {
  return UPDATE_CADENCE_HOURS.includes(value as UpdateCadenceHours) ? (value as UpdateCadenceHours) : DEFAULT_STATE.updateCadenceHours;
}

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
