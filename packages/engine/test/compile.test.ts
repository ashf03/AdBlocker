// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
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
