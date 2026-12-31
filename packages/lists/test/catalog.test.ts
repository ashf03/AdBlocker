// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseCatalog } from "../src/catalog.ts";
import { CATALOG_PATH, DOWNLOAD_CACHE_DIR } from "../src/model.ts";
import { renderAttribution } from "../src/attribution.ts";

test("list catalog and download cache stay on the locked production paths", () => {
  assert.equal(CATALOG_PATH, "packages/lists/catalog/default.json");
  assert.equal(DOWNLOAD_CACHE_DIR, "var/lists");
});

test("the default catalog records advertising, privacy, malware, and regional lists with licenses", async () => {
  const catalog = parseCatalog(JSON.parse(await readFile(new URL("../catalog/default.json", import.meta.url), "utf8")));
  const enabled = catalog.lists.filter((list) => list.defaultEnabled);
  assert.equal(enabled.some((list) => list.id === "easylist" && list.category === "advertising"), true);
  assert.equal(enabled.some((list) => list.id === "easyprivacy" && list.category === "privacy"), true);
  assert.equal(enabled.some((list) => list.id === "urlhaus-online" && list.category === "malware"), true);
  assert.equal(catalog.lists.some((list) => list.category === "regional"), true);
  assert.equal(catalog.lists.every((list) => list.sourceUrl.startsWith("https://") && list.license !== "" && list.attribution !== ""), true);
  assert.equal(catalog.lists.every((list) => list.redistribution === "separate-license"), true);
  const attribution = renderAttribution(catalog);
  assert.match(attribution, /The EasyList authors/);
  assert.match(attribution, /uBlock Origin uAssets contributors/);
  assert.match(attribution, /abuse\.ch/);
});
