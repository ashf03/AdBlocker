// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import type { StaticRulesetRef } from "../shared/artifacts.js";
import { planStaticRulesets } from "./quota.js";

function normalizeRulesets(rulesets: StaticRulesetRef[]): StaticRulesetRef[] {
  if (rulesets.length === 0) {
    return [{ id: "core", enabled: true, path: "rulesets/core.json", ruleCount: 0 }];
  }
  return rulesets.map((ruleset) => ({
    id: ruleset.id,
    enabled: ruleset.enabled,
    path: ruleset.path,
    ruleCount: typeof ruleset.ruleCount === "number" ? ruleset.ruleCount : 0
  }));
}

async function enableCoreOnly(extraIds: string[]): Promise<void> {
  try {
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: ["core"],
      ...(extraIds.length > 0 ? { disableRulesetIds: extraIds } : {})
    });
  } catch {
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: ["core"]
    });
  }
}

export async function enableCompiledRulesets(rulesets: StaticRulesetRef[]): Promise<{
  enabledRulesetIds: string[];
  disabledRulesetIds: string[];
}> {
  const normalized = normalizeRulesets(rulesets);
  const extraIds = normalized.filter((ruleset) => ruleset.id !== "core").map((ruleset) => ruleset.id);
  await enableCoreOnly(extraIds);
  const available = await chrome.declarativeNetRequest.getAvailableStaticRuleCount();
  const planned = planStaticRulesets(normalized, available);
  try {
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: planned.enableRulesetIds,
      ...(planned.disableRulesetIds.length > 0 ? { disableRulesetIds: planned.disableRulesetIds } : {})
    });
    return {
      enabledRulesetIds: planned.enableRulesetIds,
      disabledRulesetIds: planned.disableRulesetIds
    };
  } catch {
    await enableCoreOnly(extraIds);
    return {
      enabledRulesetIds: ["core"],
      disabledRulesetIds: extraIds
    };
  }
}
