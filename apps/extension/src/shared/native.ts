// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export const NATIVE_HOST_NAME = "com.adblock.host";
export const CONTROL_API_VERSION = 1;

export const NATIVE_COMMANDS = {
  health: "health",
  stats: "stats",
  pause: "pause",
  resume: "resume",
  allowlist: "allowlist",
  refreshLists: "refresh_lists",
  queryLog: "query_log",
  setQueryLog: "set_query_log",
  clearQueryLog: "clear_query_log"
} as const;

export type NativeCommand = (typeof NATIVE_COMMANDS)[keyof typeof NATIVE_COMMANDS];

export type NativeRequest = {
  version: number;
  id: string;
  command: NativeCommand;
  payload?: Record<string, unknown>;
};

export type NativeResponse = {
  version: number;
  id: string;
  ok: boolean;
  error?: string;
  payload?: Record<string, unknown>;
};

export type NativeHealth = {
  available: boolean;
  dnsReady: boolean;
  paused: boolean;
  allowlist: string[];
};

export function nativeRequest(command: NativeCommand, payload?: Record<string, unknown>, id: string = command): NativeRequest {
  return payload === undefined
    ? { version: CONTROL_API_VERSION, id, command }
    : { version: CONTROL_API_VERSION, id, command, payload };
}

export function parseNativeResponse(value: unknown): NativeResponse {
  if (value === null || typeof value !== "object") {
    return { version: CONTROL_API_VERSION, id: "", ok: false, error: "native response is not an object" };
  }
  const record = value as Record<string, unknown>;
  const version = typeof record.version === "number" ? record.version : 0;
  const id = typeof record.id === "string" ? record.id : "";
  if (version !== CONTROL_API_VERSION) {
    return { version: CONTROL_API_VERSION, id, ok: false, error: `unsupported API version ${version}` };
  }
  if (record.ok !== true) {
    return {
      version,
      id,
      ok: false,
      error: typeof record.error === "string" && record.error !== "" ? record.error : "native host rejected the request"
    };
  }
  const payload = record.payload;
  return payload !== null && typeof payload === "object"
    ? { version, id, ok: true, payload: payload as Record<string, unknown> }
    : { version, id, ok: true };
}

export function parseNativeHealth(response: NativeResponse): NativeHealth {
  if (!response.ok) {
    return { available: false, dnsReady: false, paused: false, allowlist: [] };
  }
  const payload = response.payload ?? {};
  const allowlist = Array.isArray(payload.allowlist)
    ? payload.allowlist.filter((host): host is string => typeof host === "string" && host !== "")
    : [];
  return {
    available: true,
    dnsReady: payload.dnsReady === true,
    paused: payload.paused === true,
    allowlist
  };
}

export function nativeStatusLabel(
  available: boolean,
  dnsReady: boolean,
  stats?: { blocked?: number; allowed?: number }
): string {
  if (!available) {
    return "The local network service is not reachable, and browser protection still runs on its own";
  }
  const blocked = typeof stats?.blocked === "number" ? stats.blocked : null;
  const allowed = typeof stats?.allowed === "number" ? stats.allowed : null;
  const counts =
    blocked !== null && allowed !== null
      ? ` The resolver has blocked ${blocked} names and forwarded ${allowed} names.`
      : "";
  if (dnsReady) {
    return `The local network service is reachable, and DNS protection is active.${counts}`;
  }
  return `The local network service is reachable, and DNS serving is not ready yet.${counts}`;
}
