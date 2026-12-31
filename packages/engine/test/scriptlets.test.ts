// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import test from "node:test";
import { parseFilterList } from "../src/parse.ts";
import { canonicalScriptletName, isKnownScriptlet } from "../src/scriptlets.ts";

test("scriptlet aliases resolve onto the reviewed library", () => {
  assert.equal(canonicalScriptletName("aopr"), "abort-on-property-read");
  assert.equal(isKnownScriptlet("abort-current-inline-script"), true);
  const parsed = parseFilterList("example.com##+js(aopr, adsbygoogle)\nnews.example#%#//scriptlet('prevent-fetch', '/ads/')\nexample.com#@#+js(aopr, adsbygoogle)\n");
  assert.equal(parsed.scriptlets.length, 3);
  assert.equal(parsed.scriptlets[0]?.name, "abort-on-property-read");
  assert.equal(parsed.scriptlets[2]?.isException, true);
  assert.equal(parsed.rejected.length, 0);
});

test("unknown scriptlets are rejected with a reason", () => {
  const parsed = parseFilterList("example.com##+js(not-a-real-scriptlet, x)\n");
  assert.equal(parsed.scriptlets.length, 0);
  assert.equal(parsed.rejected[0]?.reason.includes("reviewed library"), true);
});
