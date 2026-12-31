// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import test from "node:test";
import { CATALOG_PATH, DOWNLOAD_CACHE_DIR } from "../src/model.ts";

test("list catalog and download cache stay on the locked production paths", () => {
  assert.equal(CATALOG_PATH, "packages/lists/catalog/default.json");
  assert.equal(DOWNLOAD_CACHE_DIR, "var/lists");
});
