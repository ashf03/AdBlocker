// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { CompiledBundle } from "@adblock/engine";
import { ACTIVE_ARTIFACT_DIR, COMPILED_DIR } from "@adblock/lists";

async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function activateCompiledBundle(bundle: CompiledBundle): Promise<void> {
  const staging = join(COMPILED_DIR, "staging");
  const previous = join(COMPILED_DIR, "previous");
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

  await rm(previous, { recursive: true, force: true });
  try {
    await rename(ACTIVE_ARTIFACT_DIR, previous);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : "";
    if (code !== "ENOENT") {
      throw error;
    }
  }
  await rename(staging, ACTIVE_ARTIFACT_DIR);
  await rm(previous, { recursive: true, force: true });
}
