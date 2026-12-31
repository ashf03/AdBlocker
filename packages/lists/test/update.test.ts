// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import test from "node:test";
import type { ListRecord } from "../src/model.ts";
import { listEnabledForUpdate } from "../src/update.ts";

const easylist: ListRecord = {
  id: "easylist",
  title: "EasyList",
  sourceUrl: "https://easylist.to/easylist/easylist.txt",
  homepageUrl: "https://easylist.to/",
  license: "GPL-3.0-or-later OR CC-BY-SA-3.0-or-later",
  licenseUrl: "https://easylist.to/pages/licence.html",
  attribution: "The EasyList authors (https://easylist.to/)",
  updateHours: 24,
  defaultEnabled: true,
  category: "advertising",
  redistribution: "separate-license",
  minBytes: 200000
};

const indianlist: ListRecord = {
  ...easylist,
  id: "indianlist",
  title: "IndianList",
  defaultEnabled: false,
  category: "regional"
};

test("catalog updates follow default enabled lists until an explicit subscription set is supplied", () => {
  assert.equal(listEnabledForUpdate(easylist), true);
  assert.equal(listEnabledForUpdate(indianlist), false);
  assert.equal(listEnabledForUpdate(easylist, ["indianlist"]), false);
  assert.equal(listEnabledForUpdate(indianlist, ["indianlist"]), true);
});
