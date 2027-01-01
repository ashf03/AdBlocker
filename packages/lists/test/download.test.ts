// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import test from "node:test";
import { assertSecureListURL } from "../src/download.ts";

test("list downloads stay on HTTPS and refuse redirected plain HTTP URLs", () => {
  assert.doesNotThrow(() => assertSecureListURL("https://easylist.to/easylist/easylist.txt", "easylist"));
  assert.throws(() => assertSecureListURL("http://easylist.to/easylist/easylist.txt", "easylist"), /HTTPS/);
  assert.throws(() => assertSecureListURL("not-a-url", "easylist"), /HTTPS/);
});
