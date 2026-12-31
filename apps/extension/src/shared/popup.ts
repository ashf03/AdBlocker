// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { hostCovered, isPaused, type AdblockState } from "./state.js";

export const SESSION_RULESET_ID = "_session";
export const DYNAMIC_RULESET_ID = "_dynamic";

export function protectionSummary(state: AdblockState, host: string | null): string {
  if (!state.enabled) {
    return "Protection is turned off";
  }
  if (host !== null && hostCovered(host, state.allowedHosts)) {
    return "This site is on the allowlist";
  }
  if (host !== null && hostCovered(host, state.pausedHosts)) {
    return "Protection is paused for this page";
  }
  if (isPaused(state, host)) {
    return "Protection is paused for this page";
  }
  return "Protection is active for this page";
}

export function blockedCountFromBadge(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") {
    return 0;
  }
  if (trimmed.endsWith("+")) {
    const value = Number.parseInt(trimmed.slice(0, -1), 10);
    return Number.isFinite(value) ? value : null;
  }
  const value = Number.parseInt(trimmed, 10);
  return Number.isFinite(value) ? value : null;
}

export function blockedCountLabel(count: number): string {
  if (count === 1) {
    return "1 request blocked on this tab";
  }
  return `${count} requests blocked on this tab`;
}

export function blockedCountFromMatches(
  matches: Array<{ rule: { ruleId: number; rulesetId: string } }>,
  allowingDynamicRuleIds: Set<number>
): number {
  let count = 0;
  for (const match of matches) {
    if (match.rule.rulesetId === SESSION_RULESET_ID) {
      continue;
    }
    if (match.rule.rulesetId === DYNAMIC_RULESET_ID && allowingDynamicRuleIds.has(match.rule.ruleId)) {
      continue;
    }
    count += 1;
  }
  return count;
}
