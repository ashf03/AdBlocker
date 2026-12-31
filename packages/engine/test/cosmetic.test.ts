// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { compileCosmetics, cssForHost, proceduralForHost } from "../src/cosmetic.ts";
import { parseFilterList } from "../src/parse.ts";

test("cosmetic compilation generates generic, site specific, exception, and procedural selectors", () => {
  const parsed = parseFilterList(`
##.adsbygoogle
example.com##.sponsored
example.com#@#.adsbygoogle
example.com#?#div:has(> .ad)
`);
  const compiled = compileCosmetics(parsed.cosmetic);
  assert.match(compiled.css, /\.adsbygoogle/);
  assert.match(cssForHost(compiled.document, "news.example"), /\.adsbygoogle/);
  assert.equal(cssForHost(compiled.document, "example.com").includes(".adsbygoogle"), false);
  assert.match(cssForHost(compiled.document, "example.com"), /\.sponsored/);
  assert.equal(proceduralForHost(compiled.document, "example.com")[0]?.selector.includes(":has("), true);
});

test("cosmetic compilation applies real EasyList hide selectors", async () => {
  const parsed = parseFilterList(await readFile(new URL("./fixtures/easylist-fragment.txt", import.meta.url), "utf8"));
  const compiled = compileCosmetics(parsed.cosmetic);
  assert.match(compiled.css, /\.adsbygoogle/);
  assert.match(cssForHost(compiled.document, "example.com"), /\.sponsored-block/);
  assert.match(cssForHost(compiled.document, "news.example"), /#google_ads_iframe_1/);
});
