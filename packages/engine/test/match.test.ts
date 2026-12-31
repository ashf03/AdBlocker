// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { matchNetwork } from "../src/match.ts";
import { parseFilterList } from "../src/parse.ts";

test("the matcher blocks EasyList hosts and honors document exceptions", async () => {
  const parsed = parseFilterList(await readFile(new URL("./fixtures/easylist-fragment.txt", import.meta.url), "utf8"));
  assert.equal(
    matchNetwork(parsed.network, { url: "https://ad.doubleclick.net/pixel", type: "image", initiator: "https://news.example/" }),
    "block"
  );
  assert.equal(
    matchNetwork(parsed.network, { url: "https://securepubads.g.doubleclick.net/gpt.js", type: "script", initiator: "https://news.example/" }),
    "allow"
  );
  assert.equal(
    matchNetwork(parsed.network, { url: "https://example.com/", type: "main_frame", initiator: "https://example.com/" }),
    "allow"
  );
});

test("the matcher honors destination domain options", () => {
  const filters = parseFilterList("/ads/$to=ads.example\n").network;
  assert.equal(matchNetwork(filters, { url: "https://ads.example/ads/pixel", type: "image", initiator: "https://news.example/" }), "block");
  assert.equal(matchNetwork(filters, { url: "https://cdn.example/ads/pixel", type: "image", initiator: "https://news.example/" }), "none");
});

