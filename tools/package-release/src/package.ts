// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { access, readFile } from "node:fs/promises";

const requiredPaths = [
  "LICENSE",
  "README.md",
  "packages/lists/ATTRIBUTION.md",
  "packages/lists/catalog/default.json",
  "apps/extension/manifest.json",
  "apps/daemon/cmd/adblockd/main.go",
  "apps/native-host/cmd/adblock-nmh/main.go",
  "packaging/macos/launchd/com.adblock.daemon.plist",
  "packaging/macos/launchd/com.adblock.dns-watchdog.plist",
  "packaging/macos/install/install.sh",
  "packaging/macos/install/uninstall.sh",
  "packaging/macos/install/update.sh",
  "packaging/chromium/native-messaging/com.adblock.host.json",
  "packaging/release/artifacts.json"
];

async function main(): Promise<void> {
  for (const path of requiredPaths) {
    await access(path);
  }
  const artifacts = JSON.parse(await readFile("packaging/release/artifacts.json", "utf8")) as Record<string, string>;
  if (!artifacts.sourceArchive || !artifacts.daemonBinary || !artifacts.nativeHostBinary || !artifacts.extensionPackage || !artifacts.checksums) {
    throw new Error("release artifact names are incomplete");
  }
  process.stdout.write("release inputs are present and the artifact map is complete\n");
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "release packaging failed";
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
