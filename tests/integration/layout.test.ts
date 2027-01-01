// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import test from "node:test";

const lockedPaths = [
  "packages/engine/src/index.ts",
  "packages/lists/catalog/default.json",
  "apps/extension/manifest.json",
  "tools/compile-lists/src/compile.ts",
  "tools/compile-lists/src/activate.ts",
  "packages/engine/src/parse.ts",
  "packages/engine/src/compile.ts",
  "packages/lists/src/download.ts",
  "packages/lists/src/verify.ts",
  "apps/extension/artifacts/manifest.json",
  "tools/package-release/src/package.ts",
  "tools/package-release/src/extension.ts",
  "packaging/release/artifacts.json",
  "OPERATIONS.md",
  "tools/diagnose.sh",
  "tools/scan-licenses.mjs",
  "tools/scan-secrets.mjs",
  ".github/workflows/ci.yml",
  "LICENSE",
  "NOTICE",
  "SECURITY.md",
  "packages/lists/ATTRIBUTION.md",
  "store/STORE.md",
  "SUPPORT.md",
  "CONTRIBUTING.md",
  ".github/ISSUE_TEMPLATE/config.yml"
];

test("the production layout keeps every locked component on disk", async () => {
  for (const path of lockedPaths) {
    await access(path);
  }
  assert.equal(lockedPaths.length, 26);
});
