// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { NATIVE_COMMANDS } from "../shared/native.js";
import { exceptionHosts, type AdblockState } from "../shared/state.js";
import { compileUserNetworkFilters, USER_RULE_ID_BASE } from "../shared/user-filters.js";
import { readNativeHealth, sendNativeCommand } from "./native.js";
import { MAX_SESSION_RULES, planDynamicRules, RESERVED_DYNAMIC_FOR_USER } from "./quota.js";

const ALLOW_RULE_BASE = 900000;

export function sessionRulesForState(state: AdblockState): chrome.declarativeNetRequest.Rule[] {
  if (!state.enabled) {
    return [
      {
        id: ALLOW_RULE_BASE,
        priority: 10000,
        action: { type: "allowAllRequests" },
        condition: { resourceTypes: ["main_frame", "sub_frame"] }
      }
    ];
  }
  const rules: chrome.declarativeNetRequest.Rule[] = [];
  const hosts = exceptionHosts(state).slice(0, MAX_SESSION_RULES);
  hosts.forEach((host, index) => {
    rules.push({
      id: ALLOW_RULE_BASE + index + 1,
      priority: 10000,
      action: { type: "allowAllRequests" },
      condition: {
        requestDomains: [host],
        resourceTypes: ["main_frame", "sub_frame"]
      }
    });
  });
  return rules;
}

async function replaceDynamicRules(rules: chrome.declarativeNetRequest.Rule[]): Promise<void> {
  const existingDynamic = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingDynamic.map((rule) => rule.id),
    addRules: rules
  });
}

async function applyDynamicRulesWithRecovery(
  compiledDynamicRules: chrome.declarativeNetRequest.Rule[],
  userRules: chrome.declarativeNetRequest.Rule[]
): Promise<{ applied: chrome.declarativeNetRequest.Rule[]; droppedCompiledDynamic: number }> {
  let compiled = compiledDynamicRules.slice();
  let users = userRules.slice();
  let droppedCompiledDynamic = 0;
  while (true) {
    const planned = planDynamicRules(compiled, users);
    droppedCompiledDynamic += planned.droppedCompiledDynamic;
    try {
      await replaceDynamicRules(planned.rules);
      return { applied: planned.rules, droppedCompiledDynamic };
    } catch {
      if (compiled.length > 0) {
        const nextLength = Math.floor(compiled.length / 2);
        droppedCompiledDynamic += compiled.length - nextLength;
        compiled = compiled.slice(0, nextLength);
        continue;
      }
      if (users.length > 0) {
        users = users.slice(0, users.length - 1);
        continue;
      }
      await replaceDynamicRules([]);
      return { applied: [], droppedCompiledDynamic };
    }
  }
}

async function applySessionRulesWithRecovery(
  rules: chrome.declarativeNetRequest.Rule[]
): Promise<chrome.declarativeNetRequest.Rule[]> {
  let current = rules.slice(0, MAX_SESSION_RULES);
  while (true) {
    const existing = await chrome.declarativeNetRequest.getSessionRules();
    try {
      await chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: existing.map((rule) => rule.id),
        addRules: current
      });
      return current;
    } catch {
      if (current.length <= 1) {
        return current;
      }
      current = current.slice(0, Math.floor(current.length / 2));
    }
  }
}

export async function applyExtensionPolicy(
  state: AdblockState,
  compiledDynamicRules: chrome.declarativeNetRequest.Rule[]
): Promise<{ droppedUserFilters: number; droppedCompiledDynamic: number }> {
  const compiledUserRules = compileUserNetworkFilters(state.customFilters, Number.MAX_SAFE_INTEGER);
  const userRules = compiledUserRules.slice(0, RESERVED_DYNAMIC_FOR_USER);
  const droppedUserFilters = Math.max(0, compiledUserRules.length - userRules.length);
  const dynamic = await applyDynamicRulesWithRecovery(compiledDynamicRules, userRules);
  const session = await applySessionRulesWithRecovery(sessionRulesForState(state));
  await chrome.storage.local.set({
    "adblock.quotaRuntime": {
      droppedUserFilters,
      droppedCompiledDynamic: dynamic.droppedCompiledDynamic,
      userRules: userRules.length,
      compiledDynamicRules: dynamic.applied.filter((rule) => rule.id < USER_RULE_ID_BASE).length,
      sessionRules: session.length
    }
  });
  return { droppedUserFilters, droppedCompiledDynamic: dynamic.droppedCompiledDynamic };
}

export async function syncNativePolicy(state: AdblockState): Promise<{ available: boolean; dnsReady: boolean }> {
  const health = await readNativeHealth();
  if (!health.available) {
    return { available: false, dnsReady: false };
  }
  const hosts = exceptionHosts(state);
  const allowlist = await sendNativeCommand(NATIVE_COMMANDS.allowlist, { hosts }, "allowlist");
  if (!allowlist.ok) {
    return { available: false, dnsReady: false };
  }
  const mode = await sendNativeCommand(state.enabled ? NATIVE_COMMANDS.resume : NATIVE_COMMANDS.pause);
  if (!mode.ok) {
    return { available: false, dnsReady: false };
  }
  const latest = await readNativeHealth();
  return { available: latest.available, dnsReady: latest.dnsReady };
}
