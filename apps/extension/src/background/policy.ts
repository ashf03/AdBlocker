// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { CONTROL_API_VERSION, NATIVE_HOST_NAME } from "../shared/native.js";
import { type AdblockState } from "../shared/state.js";

const ALLOW_RULE_BASE = 900000;
const MAX_DYNAMIC_RULES = 30000;
const MAX_SESSION_RULES = 5000;
const RESERVED_DYNAMIC_FOR_USER = 2000;

function allowRuleId(index: number): number {
  return ALLOW_RULE_BASE + index;
}

function customNetworkRules(filters: string[]): chrome.declarativeNetRequest.Rule[] {
  const rules: chrome.declarativeNetRequest.Rule[] = [];
  filters.forEach((raw, index) => {
    const line = raw.trim();
    if (line === "" || line.startsWith("!") || line.includes("##") || line.includes("#@#") || line.includes("#%#")) {
      return;
    }
    const isException = line.startsWith("@@");
    const pattern = isException ? line.slice(2).split("$")[0] ?? "" : line.split("$")[0] ?? "";
    if (pattern === "") {
      return;
    }
    rules.push({
      id: 800000 + index + 1,
      priority: isException ? 100 : 1,
      action: { type: isException ? "allow" : "block" },
      condition: { urlFilter: pattern }
    });
  });
  return rules;
}

export async function applyExtensionPolicy(
  state: AdblockState,
  compiledDynamicRules: chrome.declarativeNetRequest.Rule[]
): Promise<{ droppedUserFilters: number; droppedCompiledDynamic: number }> {
  const userRules = customNetworkRules(state.customFilters).slice(0, RESERVED_DYNAMIC_FOR_USER);
  const droppedUserFilters = Math.max(0, customNetworkRules(state.customFilters).length - userRules.length);
  const compiledBudget = Math.max(0, MAX_DYNAMIC_RULES - userRules.length);
  const compiledRules = compiledDynamicRules.slice(0, compiledBudget);
  const droppedCompiledDynamic = Math.max(0, compiledDynamicRules.length - compiledRules.length);

  const existingDynamic = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingDynamic.map((rule) => rule.id),
    addRules: [...compiledRules, ...userRules]
  });

  const existing = await chrome.declarativeNetRequest.getSessionRules();
  const removeRuleIds = existing.map((rule) => rule.id);
  const addRules: chrome.declarativeNetRequest.Rule[] = [];

  if (!state.enabled) {
    addRules.push({
      id: ALLOW_RULE_BASE,
      priority: 10000,
      action: { type: "allowAllRequests" },
      condition: { resourceTypes: ["main_frame", "sub_frame"] }
    });
  } else {
    const hosts = [...new Set([...state.pausedHosts, ...state.allowedHosts])].slice(0, MAX_SESSION_RULES);
    hosts.forEach((host, index) => {
      addRules.push({
        id: allowRuleId(index + 1),
        priority: 10000,
        action: { type: "allowAllRequests" },
        condition: {
          initiatorDomains: [host],
          requestDomains: [host],
          resourceTypes: ["main_frame", "sub_frame"]
        }
      });
    });
  }

  await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds, addRules });
  await chrome.storage.local.set({
    "adblock.quotaRuntime": {
      droppedUserFilters,
      droppedCompiledDynamic,
      userRules: userRules.length,
      compiledDynamicRules: compiledRules.length,
      sessionRules: addRules.length
    }
  });
  return { droppedUserFilters, droppedCompiledDynamic };
}

export async function syncNativePolicy(state: AdblockState): Promise<boolean> {
  const hosts = [...new Set([...state.pausedHosts, ...state.allowedHosts])];
  try {
    await chrome.runtime.sendNativeMessage(NATIVE_HOST_NAME, {
      version: CONTROL_API_VERSION,
      id: "allowlist",
      command: "allowlist",
      payload: { hosts }
    });
    await chrome.runtime.sendNativeMessage(NATIVE_HOST_NAME, {
      version: CONTROL_API_VERSION,
      id: state.enabled ? "resume" : "pause",
      command: state.enabled ? "resume" : "pause"
    });
    return true;
  } catch {
    return false;
  }
}
