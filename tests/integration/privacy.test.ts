// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

const sourceRoots = ["apps", "packages", "tools", "packaging"];
const forbidden = [
  "google-analytics",
  "googletagmanager",
  "mixpanel",
  "amplitude.com",
  "sentry.io",
  "crashlytics",
  "telemetry.mozilla",
  "chrome.identity",
  "navigator.sendBeacon"
];

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "artifacts" || entry.name === "dist" || entry.name === "node_modules") {
        continue;
      }
      files.push(...(await walk(path)));
      continue;
    }
    if (/\.(ts|js|go|sh|json|html)$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

test("the product source has no telemetry backend, account system, or browsing upload path", async () => {
  const files = (await Promise.all(sourceRoots.map((root) => walk(root)))).flat();
  assert.ok(files.length > 20);
  for (const file of files) {
    const text = await readFile(file, "utf8");
    for (const needle of forbidden) {
      assert.equal(text.includes(needle), false, `${file} contains ${needle}`);
    }
  }
  const download = await readFile("packages/lists/src/download.ts", "utf8");
  assert.match(download, /credentials:\s*"omit"/);
  assert.match(download, /referrerPolicy:\s*"no-referrer"/);
  assert.match(download, /User-Agent": "Adblock list updater"/);
  const state = await readFile("apps/extension/src/shared/state.ts", "utf8");
  assert.match(state, /requestLogEnabled: false/);
  const manifest = await readFile("apps/extension/manifest.json", "utf8");
  assert.equal(manifest.includes("nativeMessaging"), false);
});
