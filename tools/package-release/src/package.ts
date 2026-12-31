// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { access, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { packageExtension } from "./extension.js";

function findRepoRoot(start = dirname(fileURLToPath(import.meta.url))): string {
  let dir = start;
  while (true) {
    if (existsSync(join(dir, "packages/lists/catalog/default.json"))) {
      return dir;
    }
    const parent = dirname(dir);
    if (parent === dir) {
      return process.cwd();
    }
    dir = parent;
  }
}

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
  "packaging/chromium/refresh-lists.sh",
  "packaging/chromium/install-dev-host.sh",
  "packaging/release/artifacts.json"
];

async function main(): Promise<void> {
  const root = findRepoRoot();
  for (const path of requiredPaths) {
    await access(join(root, path));
  }
  const artifacts = JSON.parse(await readFile(join(root, "packaging/release/artifacts.json"), "utf8")) as Record<string, string>;
  if (!artifacts.sourceArchive || !artifacts.daemonBinary || !artifacts.nativeHostBinary || !artifacts.extensionPackage || !artifacts.checksums) {
    throw new Error("release artifact names are incomplete");
  }
  if (process.argv.includes("--check")) {
    process.stdout.write("release inputs are present and the artifact map is complete\n");
    return;
  }
  const packaged = await packageExtension(root);
  process.stdout.write(`unpacked extension is ready at ${packaged.unpackedDir}\n`);
  process.stdout.write(`store package is ready at ${packaged.storeZip}\n`);
  process.stdout.write(`signed package is ready at ${packaged.signedCrx}\n`);
  process.stdout.write(`development extension id is ${packaged.extensionId}\n`);
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "release packaging failed";
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
