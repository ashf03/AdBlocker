// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export const REQUEST_LOG_KEY = "adblock.requestLog";
export const REQUEST_LOG_LIMIT = 1000;

export type RequestLogEntry = {
  time: number;
  tabId: number;
  url: string;
  type: string;
  blocked: boolean;
};

export function appendRequestLog(entries: RequestLogEntry[], entry: RequestLogEntry, limit = REQUEST_LOG_LIMIT): RequestLogEntry[] {
  const next = [...entries, entry];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

export function markRequestBlocked(entries: RequestLogEntry[], url: string, tabId: number): RequestLogEntry[] {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index];
    if (entry && entry.url === url && entry.tabId === tabId) {
      const copy = entries.slice();
      copy[index] = { ...entry, blocked: true };
      return copy;
    }
  }
  return entries;
}

export function formatRequestLog(entries: RequestLogEntry[]): string {
  if (entries.length === 0) {
    return "No requests have been recorded";
  }
  return entries
    .slice()
    .reverse()
    .map((entry) => {
      const stamp = new Date(entry.time).toISOString();
      const outcome = entry.blocked ? "blocked" : "seen";
      return `${stamp}  ${outcome}  ${entry.type}  ${entry.url}`;
    })
    .join("\n");
}
