// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import test from "node:test";

const lockedPaths = [
  "packages/engine/src/index.ts",
  "packages/lists/catalog/default.json",
  "packages/control/protocol.go",
  "apps/extension/manifest.json",
  "apps/daemon/cmd/adblockd/main.go",
  "apps/native-host/cmd/adblock-nmh/main.go",
  "tools/compile-lists/src/compile.ts",
  "tools/compile-lists/src/activate.ts",
  "packages/engine/src/parse.ts",
  "packages/engine/src/compile.ts",
  "packages/lists/src/download.ts",
  "packages/lists/src/verify.ts",
  "apps/extension/artifacts/manifest.json",
  "apps/daemon/internal/blocklist/blocklist.go",
  "tools/package-release/src/package.ts",
  "packaging/macos/launchd/com.adblock.daemon.plist",
  "packaging/chromium/native-messaging/com.adblock.host.json",
  "packaging/chromium/refresh-lists.sh",
  "packaging/chromium/install-dev-host.sh",
  "tools/package-release/src/extension.ts"
];

test("the production layout keeps every locked component on disk", async () => {
  for (const path of lockedPaths) {
    await access(path);
  }
  assert.equal(lockedPaths.length, 20);
});
