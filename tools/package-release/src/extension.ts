// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { spawnSync } from "node:child_process";
import { generateKeyPairSync, createHash } from "node:crypto";
import { access, cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { signCrx3, publicKeyDer } from "./crx.js";
import { extensionIdFromPublicKey, originForExtensionId } from "./ids.js";

const RUNTIME_FILES = [
  "icons/icon16.png",
  "icons/icon32.png",
  "icons/icon48.png",
  "icons/icon128.png",
  "src/popup/popup.html",
  "src/popup/popup.css",
  "src/popup/lib/rough.js",
  "src/popup/lib/ROUGHJS-LICENSE.txt",
  "src/popup/fonts/PatrickHand-Regular.ttf",
  "src/popup/fonts/OFL.txt",
  "src/logger/logger.html",
  "src/logger/logger.css",
  "src/picker/picker.html",
  "resources/noop.js",
  "resources/noop.css",
  "resources/noop.html",
  "resources/noop.txt",
  "resources/noop.json",
  "resources/1x1.gif"
];

export type PackageResult = {
  unpackedDir: string;
  storeZip: string;
  signedCrx: string;
  extensionId: string;
  checksums: string;
};

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function copyTree(source: string, target: string): Promise<void> {
  await mkdir(target, { recursive: true });
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const from = join(source, entry.name);
    const to = join(target, entry.name);
    if (entry.isDirectory()) {
      await copyTree(from, to);
      continue;
    }
    if (entry.name.endsWith(".ts") || entry.name.endsWith(".map") || entry.name.endsWith(".d.ts")) {
      continue;
    }
    await cp(from, to);
  }
}

async function ensurePackagingKey(root: string): Promise<string> {
  const keyPath = join(root, "secrets/extension.pem");
  if (await exists(keyPath)) {
    return readFile(keyPath, "utf8");
  }
  await mkdir(dirname(keyPath), { recursive: true });
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  await writeFile(keyPath, pem, { mode: 0o600 });
  return pem;
}

function zipDirectory(sourceDir: string, zipPath: string): void {
  const result = spawnSync("zip", ["-r", "-X", "-q", zipPath, "."], {
    cwd: sourceDir,
    encoding: "utf8"
  });
  if (result.status !== 0) {
    throw new Error(result.stderr || "failed to write the extension zip");
  }
}

async function sha256File(path: string): Promise<string> {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

export async function packageExtension(root: string): Promise<PackageResult> {
  const extensionRoot = join(root, "apps/extension");
  const packageRoot = join(root, "var/package");
  const unpackedDir = join(packageRoot, "unpacked");
  const storeDir = join(packageRoot, "store");
  const storeZip = join(packageRoot, "adblock-extension.zip");
  const signedCrx = join(packageRoot, "adblock-extension.crx");
  const checksums = join(packageRoot, "SHA256SUMS");

  for (const relative of ["manifest.json", "dist/src/background/service-worker.js", "dist/content/cosmetics.js", "artifacts/manifest.json"]) {
    if (!(await exists(join(extensionRoot, relative)))) {
      throw new Error(`packaged runtime file ${relative} is missing`);
    }
  }

  const privateKeyPem = await ensurePackagingKey(root);
  const publicDer = publicKeyDer(privateKeyPem);
  const publicKey = publicDer.toString("base64");
  const extensionId = extensionIdFromPublicKey(publicDer);

  await rm(packageRoot, { recursive: true, force: true });
  await mkdir(unpackedDir, { recursive: true });
  const manifest = JSON.parse(await readFile(join(extensionRoot, "manifest.json"), "utf8")) as Record<string, unknown>;
  const unpackedManifest = { ...manifest, key: publicKey };
  await writeFile(join(unpackedDir, "manifest.json"), `${JSON.stringify(unpackedManifest, null, 2)}\n`);
  for (const relative of RUNTIME_FILES) {
    const source = join(extensionRoot, relative);
    if (!(await exists(source))) {
      throw new Error(`packaged runtime file ${relative} is missing`);
    }
    const target = join(unpackedDir, relative);
    await mkdir(dirname(target), { recursive: true });
    await cp(source, target);
  }
  await copyTree(join(extensionRoot, "dist"), join(unpackedDir, "dist"));
  await copyTree(join(extensionRoot, "artifacts"), join(unpackedDir, "artifacts"));
  await cp(join(root, "LICENSE"), join(unpackedDir, "LICENSE"));

  await mkdir(storeDir, { recursive: true });
  await copyTree(unpackedDir, storeDir);
  const storeManifest = { ...manifest };
  delete storeManifest.key;
  await writeFile(join(storeDir, "manifest.json"), `${JSON.stringify(storeManifest, null, 2)}\n`);

  await rm(storeZip, { force: true });
  await rm(signedCrx, { force: true });
  zipDirectory(storeDir, storeZip);
  const unpackedZip = join(packageRoot, "adblock-extension-unpacked.zip");
  zipDirectory(unpackedDir, unpackedZip);
  await writeFile(signedCrx, signCrx3(await readFile(unpackedZip), privateKeyPem));
  await rm(unpackedZip, { force: true });
  await rm(storeDir, { recursive: true, force: true });

  const origins = [originForExtensionId(extensionId)];
  const storeId = process.env.ADBLOCK_STORE_EXTENSION_ID?.trim();
  if (storeId) {
    origins.push(originForExtensionId(storeId));
  }
  await writeFile(join(packageRoot, "allowed-origins.txt"), `${origins.join("\n")}\n`);
  await writeFile(join(packageRoot, "extension-id.txt"), `${extensionId}\n`);
  await writeFile(
    checksums,
    `${await sha256File(storeZip)}  adblock-extension.zip\n${await sha256File(signedCrx)}  adblock-extension.crx\n`
  );
  await stat(unpackedDir);
  return { unpackedDir, storeZip, signedCrx, extensionId, checksums };
}
