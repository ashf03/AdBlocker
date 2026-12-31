// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { compileFilterTexts } from "../src/compile.ts";

const fixture = `
! test list
||ads.example^
@@||ads.example^$domain=safe.example
0.0.0.0 tracker.example
##.ad-banner
example.com##.sponsored
`;

test("compilation turns verified list text into extension, cosmetic, and DNS artifacts", () => {
  const compiled = compileFilterTexts([fixture], "2026-12-31T00:00:00.000Z");
  assert.equal(compiled.dnrRules.length, 3);
  assert.equal(compiled.hostnameDocument.hostnames.some((rule) => rule.hostname === "ads.example"), true);
  assert.equal(compiled.hostnameDocument.hostnames.some((rule) => rule.hostname === "tracker.example"), true);
  assert.match(compiled.cosmeticCss, /\.ad-banner/);
  assert.equal(compiled.artifacts.report.acceptedCosmetic, 2);
  assert.equal(compiled.artifacts.staticRulesets[0]?.id, "core");
  assert.equal(typeof compiled.dnrRules[0]?.id, "number");
});

test("quota pressure keeps exceptions and hostname blocks ahead of lower value filters", () => {
  const compiled = compileFilterTexts(
    [
      `
/ads-regex/
/tracker-regex/
-ad-banner-
||high-value.example^
@@||allow.example^
`
    ],
    "2026-12-31T00:00:00.000Z",
    { staticRules: 2, dynamicRules: 2000, staticRegexRules: 0, dynamicRegexRules: 0 }
  );

  const kept = compiled.dnrRules.map((rule) => rule.condition.urlFilter ?? rule.condition.regexFilter);
  assert.equal(kept.includes("||allow.example^"), true);
  assert.equal(kept.includes("||high-value.example^"), true);
  assert.equal(compiled.artifacts.report.quota.staticUsed, 2);
  assert.equal(
    compiled.artifacts.report.rejected.some((entry) => entry.reason.includes("quota")),
    true
  );
  assert.equal(compiled.hostnameDocument.hostnames.some((rule) => rule.hostname === "high-value.example"), true);
});

test("compilation of public list fragments records versions, stable identifiers, and DNS hostnames", async () => {
  const texts = await Promise.all([
    readFile(new URL("./fixtures/easylist-fragment.txt", import.meta.url), "utf8"),
    readFile(new URL("./fixtures/easyprivacy-fragment.txt", import.meta.url), "utf8")
  ]);
  const first = compileFilterTexts(texts, "2026-12-31T00:00:00.000Z");
  const second = compileFilterTexts(texts, "2026-12-31T00:00:00.000Z");
  assert.equal(first.artifacts.lists[0]?.title, "EasyList");
  assert.equal(first.artifacts.lists[1]?.version, "202612310849");
  assert.deepEqual(
    first.dnrRules.map((rule) => rule.id),
    second.dnrRules.map((rule) => rule.id)
  );
  assert.equal(first.dnrRules.some((rule) => rule.action.type === "allowAllRequests"), true);
  assert.equal(first.hostnameDocument.hostnames.some((rule) => rule.hostname === "doubleclick.net" && rule.wildcard), true);
  assert.equal(first.artifacts.report.quota.staticUsed, first.dnrRules.length);
});

test("compilation merges large public sized lists without overflowing the call stack", () => {
  const lines = ["! Title: Scale", "! Version: 1"];
  for (let i = 0; i < 80000; i += 1) {
    lines.push(`||ads${i}.example^`);
  }
  const compiled = compileFilterTexts([lines.join("\n"), lines.join("\n")], "2026-12-31T00:00:00.000Z");
  assert.equal(compiled.artifacts.report.quota.staticUsed, 80000);
  assert.equal(compiled.artifacts.staticRulesets.length, 3);
  assert.equal(compiled.artifacts.staticRulesets[0]?.id, "core");
  assert.equal(compiled.artifacts.staticRulesets[0]?.enabled, true);
  assert.equal(compiled.artifacts.staticRulesets[1]?.enabled, false);
  assert.equal(compiled.hostnameDocument.hostnames.length > 0, true);
});

test("compilation splits static rules across packaged rulesets", () => {
  const lines = ["! Title: Split"];
  for (let i = 0; i < 30001; i += 1) {
    lines.push(`||split${i}.example^`);
  }
  const compiled = compileFilterTexts([lines.join("\n")], "2026-12-31T00:00:00.000Z");
  assert.equal(compiled.dnrRules.length, 30001);
  assert.equal(compiled.staticRulesets.length, 2);
  assert.equal(compiled.staticRulesets[0]?.ruleCount, 30000);
  assert.equal(compiled.staticRulesets[1]?.id, "static-1");
  assert.equal(compiled.staticRulesets[1]?.ruleCount, 1);
});

test("redirect filters compile onto bundled extension resources", () => {
  const compiled = compileFilterTexts(["||ads.example/banner.js$script,redirect=noop.js\n"], "2026-12-31T00:00:00.000Z");
  assert.equal(compiled.dnrRules[0]?.action.type, "redirect");
  assert.equal(compiled.dnrRules[0]?.action.redirect?.extensionPath, "/resources/noop.js");
  assert.equal(compiled.dnrRules[0]?.condition.resourceTypes?.includes("script"), true);
});

test("compilation rejects regular expressions that Chromium RE2 cannot load", () => {
  const compiled = compileFilterTexts(
    [
      String.raw`@@/^https:\/\/[^\/]+\/\?(?!tid=)[a-z]{1,6}=[0-9a-f]{4,16}$/$frame,3p,domain=intercelestial.com|pahe.plus`,
      "/ads-regex/"
    ],
    "2026-12-31T00:00:00.000Z"
  );
  assert.equal(
    compiled.dnrRules.some((rule) => rule.condition.regexFilter?.includes("(?!tid=)")),
    false
  );
  assert.equal(compiled.dnrRules.some((rule) => rule.condition.regexFilter === "ads-regex"), true);
  assert.equal(
    compiled.artifacts.report.rejected.some((entry) => entry.reason.includes("lookahead")),
    true
  );
});

test("compilation rejects regular expressions whose compiled Chromium memory exceeds 2KB", () => {
  const compiled = compileFilterTexts(
    [
      String.raw`/^https:\/\/[a-z]\.pussyspace\.(?:com|net)\/(?:yip?|xvs)\/videos\/thumbs169l\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{32}(?:-\d)?\/[0-9a-f]{32}\.\d{1,2}\.jpg$/`,
      "/ads-regex/"
    ],
    "2026-12-31T00:00:00.000Z"
  );
  assert.equal(
    compiled.dnrRules.some((rule) => rule.condition.regexFilter?.includes("[0-9a-f]{32}")),
    false
  );
  assert.equal(compiled.dnrRules.some((rule) => rule.condition.regexFilter === "ads-regex"), true);
  assert.equal(
    compiled.artifacts.report.rejected.some((entry) => entry.reason.includes("compiled size")),
    true
  );
});

test("compilation keeps a short hexadecimal counted repeat that Chromium can still load", () => {
  const compiled = compileFilterTexts([String.raw`/\/\d{1,2}\/[a-f0-9]{32}$/`], "2026-12-31T00:00:00.000Z");
  assert.equal(compiled.dnrRules[0]?.condition.regexFilter, String.raw`\/\d{1,2}\/[a-f0-9]{32}$`);
});

