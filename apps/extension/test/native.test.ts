// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import test from "node:test";
import {
  CONTROL_API_VERSION,
  NATIVE_COMMANDS,
  NATIVE_HOST_NAME,
  nativeRequest,
  nativeStatusLabel,
  parseNativeHealth,
  parseNativeResponse
} from "../src/shared/native.ts";

test("the extension talks to the locked native messaging host identity", () => {
  assert.equal(NATIVE_HOST_NAME, "com.adblock.host");
  assert.equal(CONTROL_API_VERSION, 1);
  assert.equal(NATIVE_COMMANDS.refreshLists, "refresh_lists");
  assert.deepEqual(nativeRequest(NATIVE_COMMANDS.allowlist, { hosts: ["example.com"] }, "allowlist"), {
    version: 1,
    id: "allowlist",
    command: "allowlist",
    payload: { hosts: ["example.com"] }
  });
});

test("native health reports DNS readiness and rejects a mismatched API version", () => {
  const health = parseNativeHealth(
    parseNativeResponse({
      version: 1,
      id: "health",
      ok: true,
      payload: { paused: false, dnsReady: true, allowlist: ["example.com"] }
    })
  );
  assert.equal(health.available, true);
  assert.equal(health.dnsReady, true);
  assert.deepEqual(health.allowlist, ["example.com"]);
  assert.equal(parseNativeResponse({ version: 2, id: "health", ok: true }).ok, false);
  assert.equal(parseNativeHealth({ version: 1, id: "health", ok: false }).available, false);
  assert.match(nativeStatusLabel(false, false), /not reachable/);
  assert.match(nativeStatusLabel(false, false), /browser protection still runs on its own/);
  assert.match(nativeStatusLabel(true, false), /not ready yet/);
  assert.match(nativeStatusLabel(true, true), /DNS protection is active/);
  assert.match(nativeStatusLabel(true, true, { blocked: 4, allowed: 9 }), /blocked 4 names and forwarded 9 names/);
});
