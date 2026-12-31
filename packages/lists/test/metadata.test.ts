// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import test from "node:test";
import { looksLikeFilterList, parseListHeader } from "../src/metadata.ts";

test("list headers keep title, version, and expiry from public list comments", () => {
  const header = parseListHeader(`! Title: EasyPrivacy
! Version: 202612310849
! Expires: 4 days
||tracker.example^
`);
  assert.equal(header.title, "EasyPrivacy");
  assert.equal(header.version, "202612310849");
  assert.equal(header.expires, "4 days");
  assert.equal(looksLikeFilterList("||ads.example^\n"), true);
  assert.equal(looksLikeFilterList("not a filter list\n"), false);
});
