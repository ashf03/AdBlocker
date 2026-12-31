// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import test from "node:test";
import { CONTROL_API_VERSION, NATIVE_HOST_NAME } from "../src/shared/native.ts";

test("the extension talks to the locked native messaging host identity", () => {
  assert.equal(NATIVE_HOST_NAME, "com.adblock.host");
  assert.equal(CONTROL_API_VERSION, 1);
});
