// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import test from "node:test";
import { CHROMIUM_DNR_LIMITS, COMPILE_QUOTAS } from "../src/limits.ts";

test("Chromium declarativeNetRequest quotas stay at the documented Manifest V3 values", () => {
  assert.equal(CHROMIUM_DNR_LIMITS.guaranteedMinimumStaticRules, 30000);
  assert.equal(CHROMIUM_DNR_LIMITS.globalStaticRulePool, 300000);
  assert.equal(CHROMIUM_DNR_LIMITS.maxStaticRulesets, 100);
  assert.equal(CHROMIUM_DNR_LIMITS.maxEnabledStaticRulesets, 50);
  assert.equal(CHROMIUM_DNR_LIMITS.maxDynamicRules, 30000);
  assert.equal(CHROMIUM_DNR_LIMITS.maxUnsafeDynamicRules, 5000);
  assert.equal(CHROMIUM_DNR_LIMITS.maxSessionRules, 5000);
  assert.equal(CHROMIUM_DNR_LIMITS.maxRegexRules, 1000);
  assert.equal(CHROMIUM_DNR_LIMITS.maxRegexRuleBytes, 2048);
  assert.equal(COMPILE_QUOTAS.staticRules, 300000);
  assert.equal(COMPILE_QUOTAS.guaranteedStaticRules, 30000);
  assert.equal(COMPILE_QUOTAS.staticRulesetSize, 30000);
  assert.equal(COMPILE_QUOTAS.reservedDynamicRulesForUserFilters, 2000);
  assert.equal(COMPILE_QUOTAS.reservedSessionRulesForPolicy, 5000);
});
