// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import type { StaticRulesetRef } from "../shared/artifacts.js";

export const MAX_DYNAMIC_RULES = 30000;
export const MAX_SESSION_RULES = 5000;
export const RESERVED_DYNAMIC_FOR_USER = 2000;
export const MAX_ENABLED_STATIC_RULESETS = 50;

export function concatRules<T>(left: T[], right: T[]): T[] {
  const out = left.slice();
  for (const item of right) {
    out.push(item);
  }
  return out;
}

export function planStaticRulesets(
  rulesets: StaticRulesetRef[],
  availableStaticRules: number
): { enableRulesetIds: string[]; disableRulesetIds: string[] } {
  const enableRulesetIds: string[] = [];
  const disableRulesetIds: string[] = [];
  let remaining = Math.max(0, availableStaticRules);
  for (const ruleset of rulesets) {
    const guaranteed = ruleset.id === "core";
    const fits =
      enableRulesetIds.length < MAX_ENABLED_STATIC_RULESETS && (guaranteed || ruleset.ruleCount <= remaining);
    if (fits) {
      enableRulesetIds.push(ruleset.id);
      if (!guaranteed) {
        remaining -= ruleset.ruleCount;
      }
    } else {
      disableRulesetIds.push(ruleset.id);
    }
  }
  if (!enableRulesetIds.includes("core")) {
    enableRulesetIds.unshift("core");
  }
  return { enableRulesetIds, disableRulesetIds };
}

export function planDynamicRules(
  compiledDynamicRules: chrome.declarativeNetRequest.Rule[],
  userRules: chrome.declarativeNetRequest.Rule[]
): {
  rules: chrome.declarativeNetRequest.Rule[];
  droppedUserFilters: number;
  droppedCompiledDynamic: number;
} {
  const keptUser = userRules.slice(0, RESERVED_DYNAMIC_FOR_USER);
  const compiledBudget = Math.max(0, MAX_DYNAMIC_RULES - keptUser.length);
  const keptCompiled = compiledDynamicRules.slice(0, compiledBudget);
  return {
    rules: concatRules(keptCompiled, keptUser),
    droppedUserFilters: Math.max(0, userRules.length - keptUser.length),
    droppedCompiledDynamic: Math.max(0, compiledDynamicRules.length - keptCompiled.length)
  };
}

export function shrinkRules(
  compiledDynamicRules: chrome.declarativeNetRequest.Rule[],
  userRules: chrome.declarativeNetRequest.Rule[]
): chrome.declarativeNetRequest.Rule[] {
  if (compiledDynamicRules.length > 0) {
    return concatRules(compiledDynamicRules.slice(0, Math.floor(compiledDynamicRules.length / 2)), userRules);
  }
  return userRules.slice(0, Math.max(0, userRules.length - 1));
}
