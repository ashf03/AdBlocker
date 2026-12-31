// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { excludeMatchesForHosts } from "../src/background/injection.ts";
import { sessionRulesForState } from "../src/background/policy.ts";
import { planDynamicRules, planStaticRulesets } from "../src/background/quota.ts";
import { DEFAULT_STATE, isPaused } from "../src/shared/state.ts";
import { compileUserNetworkFilters, USER_RULE_ID_BASE } from "../src/shared/user-filters.ts";

test("the extension manifest keeps only the permissions required for filtering, storage, native messaging, injection, and list updates", async () => {
  const manifest = JSON.parse(await readFile(new URL("../manifest.json", import.meta.url), "utf8")) as {
    permissions: string[];
    host_permissions: string[];
    content_scripts?: unknown;
    declarative_net_request: { rule_resources: Array<{ id: string; path: string }> };
  };
  assert.deepEqual(manifest.permissions, [
    "declarativeNetRequest",
    "storage",
    "nativeMessaging",
    "scripting",
    "alarms",
    "activeTab"
  ]);
  assert.deepEqual(manifest.host_permissions, ["<all_urls>"]);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.declarative_net_request.rule_resources[0]?.id, "core");
  assert.equal(manifest.declarative_net_request.rule_resources[0]?.path, "artifacts/rulesets/core.json");
});

test("pause and allowlist coverage includes the site and its subdomains", () => {
  const state = { ...DEFAULT_STATE, pausedHosts: ["example.com"], allowedHosts: ["safe.example"] };
  assert.equal(isPaused(state, "example.com"), true);
  assert.equal(isPaused(state, "cdn.example.com"), true);
  assert.equal(isPaused(state, "safe.example"), true);
  assert.equal(isPaused(state, "other.example"), false);
  assert.equal(isPaused({ ...state, enabled: false }, "other.example"), true);
});

test("temporary exceptions become document allow rules and global disable allows every frame", () => {
  const paused = sessionRulesForState({ ...DEFAULT_STATE, pausedHosts: ["example.com"] });
  assert.equal(paused[0]?.action.type, "allowAllRequests");
  assert.deepEqual(paused[0]?.condition.requestDomains, ["example.com"]);
  const disabled = sessionRulesForState({ ...DEFAULT_STATE, enabled: false });
  assert.equal(disabled.length, 1);
  assert.equal(disabled[0]?.condition.resourceTypes !== undefined, true);
});

test("custom network filters compile into reserved dynamic rules", () => {
  const rules = compileUserNetworkFilters(
    ["||ads.example^", "@@||ads.example^$domain=safe.example", "example.com##.ad", "! comment"],
    10
  );
  assert.equal(rules.length, 2);
  assert.equal(rules[0]?.id, USER_RULE_ID_BASE + 1);
  assert.equal(rules[0]?.condition.urlFilter, "||ads.example^");
  assert.equal(rules[1]?.action.type, "allow");
  assert.deepEqual(rules[1]?.condition.initiatorDomains, ["safe.example"]);
});

test("paused sites are excluded from cosmetic and scriptlet injection", () => {
  assert.deepEqual(excludeMatchesForHosts(["example.com"]), ["*://example.com/*", "*://*.example.com/*"]);
});

test("static ruleset planning keeps the guaranteed core set and enables extra sets only while quota remains", () => {
  const planned = planStaticRulesets(
    [
      { id: "core", enabled: true, path: "rulesets/core.json", ruleCount: 30000 },
      { id: "static-1", enabled: false, path: "rulesets/static-1.json", ruleCount: 30000 },
      { id: "static-2", enabled: false, path: "rulesets/static-2.json", ruleCount: 30000 }
    ],
    30000
  );
  assert.deepEqual(planned.enableRulesetIds, ["core", "static-1"]);
  assert.deepEqual(planned.disableRulesetIds, ["static-2"]);
});

test("dynamic quota planning keeps user filters and trims compiled overflow", () => {
  const compiled = Array.from({ length: 29000 }, (_, index) => ({
    id: index + 1,
    action: { type: "block" },
    condition: { urlFilter: `||ads${index}.example^` }
  }));
  const users = Array.from({ length: 10 }, (_, index) => ({
    id: USER_RULE_ID_BASE + index + 1,
    action: { type: "block" },
    condition: { urlFilter: `||custom${index}.example^` }
  }));
  const planned = planDynamicRules(compiled, users);
  assert.equal(planned.rules.length, 29010);
  assert.equal(planned.droppedCompiledDynamic, 0);
  const overflow = planDynamicRules(
    Array.from({ length: 30000 }, (_, index) => ({
      id: index + 1,
      action: { type: "block" },
      condition: { urlFilter: `||ads${index}.example^` }
    })),
    users
  );
  assert.equal(overflow.rules.length, 30000);
  assert.equal(overflow.droppedCompiledDynamic, 10);
});
