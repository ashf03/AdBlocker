// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { excludeMatchesForHosts } from "../src/background/injection.ts";
import { sessionRulesForState } from "../src/background/policy.ts";
import { planDynamicRules, planStaticRulesets } from "../src/background/quota.ts";
import {
  blockedCountFromBadge,
  blockedCountFromMatches,
  blockedCountLabel,
  protectionSummary
} from "../src/shared/popup.ts";
import { appendRequestLog, formatRequestLog, markRequestBlocked } from "../src/shared/logger.ts";
import { defaultEnabledListIds, resolveEnabledListIds } from "../src/shared/lists.ts";
import { cosmeticFilterFor, isSafeSelector } from "../src/shared/picker.ts";
import { DEFAULT_STATE, isPaused, normalizeCadenceHours } from "../src/shared/state.ts";
import { compileUserNetworkFilters, USER_RULE_ID_BASE } from "../src/shared/user-filters.ts";

test("the extension manifest keeps only the permissions required for filtering, storage, native messaging, injection, and list updates", async () => {
  const manifest = JSON.parse(await readFile(new URL("../manifest.json", import.meta.url), "utf8")) as {
    permissions: string[];
    host_permissions: string[];
    content_scripts?: unknown;
    icons: Record<string, string>;
    action: { default_icon: Record<string, string> };
    options_page?: unknown;
    declarative_net_request: { rule_resources: Array<{ id: string; path: string }> };
  };
  assert.deepEqual(manifest.permissions, [
    "declarativeNetRequest",
    "storage",
    "nativeMessaging",
    "scripting",
    "alarms",
    "activeTab",
    "webRequest"
  ]);
  assert.deepEqual(manifest.host_permissions, ["<all_urls>"]);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.options_page, undefined);
  assert.equal(manifest.declarative_net_request.rule_resources[0]?.id, "core");
  assert.equal(manifest.declarative_net_request.rule_resources[0]?.path, "artifacts/rulesets/core.json");
  assert.deepEqual(manifest.icons, {
    "16": "icons/icon16.png",
    "32": "icons/icon32.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  });
  assert.deepEqual(manifest.action.default_icon, manifest.icons);
  for (const path of Object.values(manifest.icons)) {
    await readFile(new URL(`../${path}`, import.meta.url));
  }
});

test("the popup document shows protection state, the current tab blocked count, pause, and a settings tab", async () => {
  const html = await readFile(new URL("../src/popup/popup.html", import.meta.url), "utf8");
  assert.equal(html.includes('id="status"'), true);
  assert.equal(html.includes('id="blocked"'), true);
  assert.equal(html.includes('id="blocked-number"'), true);
  assert.equal(html.includes('id="pause"'), true);
  assert.equal(html.includes('id="tab-settings"'), true);
  assert.equal(html.includes('id="panel-settings"'), true);
  assert.equal(html.includes('id="allow-form"'), true);
  assert.equal(html.includes('id="custom-filters"'), true);
  assert.equal(html.includes('id="list-subscriptions"'), true);
  assert.equal(html.includes('id="update-cadence"'), true);
  assert.equal(html.includes('id="pick-element"'), true);
  assert.equal(html.includes('id="open-logger"'), true);
  assert.equal(html.includes('id="toggle-log"'), true);
  assert.equal(html.includes('id="toggle-query-log"'), true);
  assert.equal(html.includes('id="clear-query-log"'), true);
  assert.equal(html.includes('src="lib/rough.js"'), true);
  assert.equal(html.includes('id="mascot"'), true);
  assert.equal(html.includes('class="holes"'), true);
  await readFile(new URL("../src/popup/lib/rough.js", import.meta.url));
  await readFile(new URL("../src/popup/lib/ROUGHJS-LICENSE.txt", import.meta.url));
  await readFile(new URL("../src/popup/fonts/PatrickHand-Regular.ttf", import.meta.url));
  await readFile(new URL("../src/popup/fonts/OFL.txt", import.meta.url));
});

test("popup protection text distinguishes off, allowlisted, paused, and active pages", () => {
  assert.equal(protectionSummary({ ...DEFAULT_STATE, enabled: false }, "example.com"), "Protection is turned off");
  assert.equal(
    protectionSummary({ ...DEFAULT_STATE, allowedHosts: ["example.com"] }, "cdn.example.com"),
    "This site is on the allowlist"
  );
  assert.equal(
    protectionSummary({ ...DEFAULT_STATE, pausedHosts: ["example.com"] }, "example.com"),
    "Protection is paused for this page"
  );
  assert.equal(protectionSummary(DEFAULT_STATE, "example.com"), "Protection is active for this page");
});

test("blocked counts ignore session allows and dynamic exception rules", () => {
  assert.equal(blockedCountFromBadge(""), 0);
  assert.equal(blockedCountFromBadge("12"), 12);
  assert.equal(blockedCountFromBadge("999+"), 999);
  assert.equal(blockedCountLabel(1), "1 request blocked on this tab");
  assert.equal(
    blockedCountFromMatches(
      [
        { rule: { ruleId: 11, rulesetId: "core" } },
        { rule: { ruleId: 12, rulesetId: "_session" } },
        { rule: { ruleId: 13, rulesetId: "_dynamic" } },
        { rule: { ruleId: 14, rulesetId: "_dynamic" } }
      ],
      new Set([13])
    ),
    2
  );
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

test("custom regular expressions that Chromium RE2 cannot compile are skipped", () => {
  const rules = compileUserNetworkFilters(
    [String.raw`/^https:\/\/[^\/]+\/\?(?!tid=)[a-z]+$/`, "/ads-regex/"],
    10
  );
  assert.equal(rules.length, 1);
  assert.equal(rules[0]?.condition.regexFilter, "ads-regex");
});

test("custom regular expressions whose compiled Chromium memory exceeds 2KB are skipped", () => {
  const rules = compileUserNetworkFilters(
    [
      String.raw`/^https:\/\/[a-z]\.pussyspace\.(?:com|net)\/(?:yip?|xvs)\/videos\/thumbs169l\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{32}(?:-\d)?\/[0-9a-f]{32}\.\d{1,2}\.jpg$/`,
      String.raw`/^https:\/\/www\.pussyspace\.(?:com|net)\/upload\/cat\.image\/[_3a-z]{2,16}\.jpg$/`,
      String.raw`/\/\d{1,2}\/[a-f0-9]{32}$/`,
      "/ads-regex/"
    ],
    10
  );
  assert.equal(rules.length, 2);
  assert.equal(rules[0]?.condition.regexFilter, String.raw`\/\d{1,2}\/[a-f0-9]{32}$`);
  assert.equal(rules[1]?.condition.regexFilter, "ads-regex");
});

test("custom regular expressions keep a trailing end anchor and still honor later options", () => {
  const rules = compileUserNetworkFilters(
    [String.raw`/\/ads\.example\/banner\.js$/`, String.raw`/tracker\.example\/pixel$/$script`],
    10
  );
  assert.equal(rules.length, 2);
  assert.equal(rules[0]?.condition.regexFilter, String.raw`\/ads\.example\/banner\.js$`);
  assert.equal(rules[1]?.condition.regexFilter, String.raw`tracker\.example\/pixel$`);
  assert.deepEqual(rules[1]?.condition.resourceTypes, ["script"]);
});

test("the cosmetic content script stays a classic script without module syntax", async () => {
  const source = await readFile(new URL("../src/content/cosmetics.ts", import.meta.url), "utf8");
  assert.equal(/^\s*(import|export)\b/m.test(source), false);
  assert.equal(source.includes("(() => {"), true);
  const built = await readFile(new URL("../dist/content/cosmetics.js", import.meta.url), "utf8");
  assert.equal(/\b(import|export)\b/.test(built), false);
  assert.equal(built.includes("sourceMappingURL"), false);
  const picker = await readFile(new URL("../src/content/picker.ts", import.meta.url), "utf8");
  assert.equal(/^\s*(import|export)\b/m.test(picker), false);
  const builtPicker = await readFile(new URL("../dist/content/picker.js", import.meta.url), "utf8");
  assert.equal(/\b(import|export)\b/.test(builtPicker), false);
});

test("list subscriptions fall back to catalog defaults and keep only known identifiers", () => {
  const catalog = {
    lists: [
      {
        id: "easylist",
        title: "EasyList",
        category: "advertising",
        license: "GPL",
        attribution: "EasyList",
        defaultEnabled: true,
        updateHours: 24
      },
      {
        id: "indianlist",
        title: "IndianList",
        category: "regional",
        license: "GPL",
        attribution: "IndianList",
        defaultEnabled: false,
        updateHours: 24
      }
    ]
  };
  assert.deepEqual(defaultEnabledListIds(catalog), ["easylist"]);
  assert.deepEqual(resolveEnabledListIds(catalog, []), ["easylist"]);
  assert.deepEqual(resolveEnabledListIds(catalog, ["indianlist", "missing"]), ["indianlist"]);
  assert.equal(normalizeCadenceHours(24), 24);
  assert.equal(normalizeCadenceHours(3), 12);
});

test("picked cosmetic filters stay host scoped and reject unsafe selectors", () => {
  assert.equal(isSafeSelector(".ad-banner"), true);
  assert.equal(isSafeSelector("div##.ad"), false);
  assert.equal(cosmeticFilterFor("News.Example.", ".ad-banner"), "news.example##.ad-banner");
  assert.equal(cosmeticFilterFor("example.com", "div{display:none}"), null);
});

test("the request log stays bounded, can mark blocked requests, and formats newest entries first", () => {
  const first = { time: 1, tabId: 7, url: "https://ads.example/a.js", type: "script", blocked: false };
  const second = { time: 2, tabId: 7, url: "https://cdn.example/app.js", type: "script", blocked: false };
  const appended = appendRequestLog([first], second, 1);
  assert.deepEqual(appended, [second]);
  const blocked = markRequestBlocked([first, second], first.url, 7);
  assert.equal(blocked[0]?.blocked, true);
  assert.match(formatRequestLog(blocked), /blocked/);
  assert.equal(formatRequestLog([]), "No requests have been recorded");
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
