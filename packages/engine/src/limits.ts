// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export const CHROMIUM_DNR_LIMITS = {
  guaranteedMinimumStaticRules: 30000,
  globalStaticRulePool: 300000,
  maxStaticRulesets: 100,
  maxEnabledStaticRulesets: 50,
  maxDynamicRules: 30000,
  maxUnsafeDynamicRules: 5000,
  maxSessionRules: 5000,
  maxUnsafeSessionRules: 5000,
  maxRegexRules: 1000,
  maxRegexRuleBytes: 2048,
  maxDisabledStaticRules: 5000
} as const;

export const COMPILE_QUOTAS = {
  staticRules: CHROMIUM_DNR_LIMITS.globalStaticRulePool,
  guaranteedStaticRules: CHROMIUM_DNR_LIMITS.guaranteedMinimumStaticRules,
  staticRulesetSize: CHROMIUM_DNR_LIMITS.guaranteedMinimumStaticRules,
  staticRegexRules: CHROMIUM_DNR_LIMITS.maxRegexRules,
  dynamicRules: CHROMIUM_DNR_LIMITS.maxDynamicRules,
  dynamicRegexRules: CHROMIUM_DNR_LIMITS.maxRegexRules,
  reservedDynamicRulesForUserFilters: 2000,
  reservedSessionRulesForPolicy: CHROMIUM_DNR_LIMITS.maxSessionRules
} as const;

export const COMPILED_ARTIFACT_VERSION = 1;
