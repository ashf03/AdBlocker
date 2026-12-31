// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseFilterList } from "../src/parse.ts";

test("the parser reads real EasyList and EasyPrivacy fragments", async () => {
  const easylist = parseFilterList(await readFile(new URL("./fixtures/easylist-fragment.txt", import.meta.url), "utf8"));
  const easyprivacy = parseFilterList(await readFile(new URL("./fixtures/easyprivacy-fragment.txt", import.meta.url), "utf8"));

  assert.equal(easylist.metadata.title, "EasyList");
  assert.equal(easylist.metadata.version, "202612310849");
  assert.equal(easylist.network.some((filter) => filter.pattern === "||doubleclick.net^" && filter.hostnameAnchor), true);
  assert.equal(easylist.network.some((filter) => filter.raw.startsWith("@@||securepubads")), true);
  assert.equal(easylist.cosmetic.some((filter) => filter.selector === ".adsbygoogle" && filter.domains.length === 0), true);
  assert.equal(easylist.cosmetic.some((filter) => filter.selector === ".sponsored-block" && filter.domains.includes("example.com")), true);
  assert.equal(easyprivacy.metadata.title, "EasyPrivacy");
  assert.equal(easyprivacy.hostnames.some((rule) => rule.hostname === "stats.example-cdn.com" && rule.cname), true);
});

test("the parser records unsupported options instead of dropping them silently", () => {
  const parsed = parseFilterList("||ads.example^$csp=script-src 'none'\n");
  assert.equal(parsed.network.length, 0);
  assert.equal(parsed.rejected[0]?.reason.includes("csp"), true);
});

test("the parser honors destination domains, badfilter cancellation, and path scoped hostnames", () => {
  const parsed = parseFilterList(`
||ads.example^$to=news.example
||tracker.example^
||tracker.example^$badfilter
||cdn.example/ads.js
`);
  assert.equal(parsed.network.some((filter) => filter.requestDomains.includes("news.example")), true);
  assert.equal(parsed.network.some((filter) => filter.raw === "||tracker.example^"), false);
  assert.equal(parsed.hostnames.some((rule) => rule.hostname === "cdn.example"), false);
});

test("the parser treats bare malware hostnames as DNS and network blocks", () => {
  const parsed = parseFilterList("! Title: Online Malicious URL Blocklist\nmalware.example\n1.2.3.4\n");
  assert.equal(parsed.hostnames.some((rule) => rule.hostname === "malware.example" && rule.wildcard), true);
  assert.equal(parsed.network.some((filter) => filter.pattern === "||malware.example^"), true);
  assert.equal(parsed.network.some((filter) => filter.pattern === "://1.2.3.4"), true);
});


