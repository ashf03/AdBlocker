// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { CompiledBundle } from "@adblock/engine";
import { ACTIVE_ARTIFACT_DIR, COMPILED_DIR, resolveRepoPath } from "@adblock/lists";

async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function activateCompiledBundle(bundle: CompiledBundle, attribution: string): Promise<void> {
  const compiledDir = resolveRepoPath(COMPILED_DIR);
  const activeDir = resolveRepoPath(ACTIVE_ARTIFACT_DIR);
  const staging = join(compiledDir, "staging");
  const previous = join(compiledDir, "previous");
  await rm(staging, { recursive: true, force: true });
  await mkdir(join(staging, "rulesets"), { recursive: true });
  await writeJson(join(staging, "manifest.json"), bundle.artifacts);
  await writeJson(join(staging, "rulesets", "core.json"), bundle.dnrRules);
  await writeJson(join(staging, "dynamic-rules.json"), bundle.dynamicRules);
  await writeFile(join(staging, "cosmetics.css"), `${bundle.cosmeticCss}\n`, "utf8");
  await writeJson(join(staging, "cosmetics.json"), bundle.cosmetics);
  await writeJson(join(staging, "scriptlets.json"), bundle.scriptlets);
  await writeFile(join(staging, "scriptlet-main.js"), bundle.scriptletMain, "utf8");
  await writeJson(join(staging, "hostnames.json"), bundle.hostnameDocument);
  await writeJson(join(staging, "report.json"), bundle.artifacts.report);
  await writeFile(join(staging, "ATTRIBUTION.txt"), attribution, "utf8");

  await rm(previous, { recursive: true, force: true });
  try {
    await rename(activeDir, previous);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : "";
    if (code !== "ENOENT") {
      throw error;
    }
  }
  await rename(staging, activeDir);
  await rm(previous, { recursive: true, force: true });
}
