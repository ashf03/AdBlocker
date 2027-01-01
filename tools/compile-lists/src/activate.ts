// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { CompiledBundle, CompileReport } from "@adblock/engine";
import { ACTIVE_ARTIFACT_DIR, COMPILED_DIR, resolveRepoPath } from "@adblock/lists";

async function writeJson(path: string, value: unknown, pretty = false): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const body = pretty ? JSON.stringify(value, null, 2) : JSON.stringify(value);
  await writeFile(path, `${body}\n`, "utf8");
}

function summarizeReport(report: CompileReport): Record<string, unknown> {
  return {
    acceptedNetwork: report.acceptedNetwork,
    acceptedCosmetic: report.acceptedCosmetic,
    acceptedScriptlets: report.acceptedScriptlets,
    rejectedCount: report.rejected.length,
    staticRuleCount: report.staticRuleCount,
    dynamicRuleCount: report.dynamicRuleCount,
    regexRuleCount: report.regexRuleCount,
    quota: report.quota,
    lists: report.lists
  };
}

export function artifactIndex(bundle: CompiledBundle): Record<string, unknown> {
  return {
    version: bundle.artifacts.version,
    generatedAt: bundle.artifacts.generatedAt,
    lists: bundle.artifacts.lists,
    staticRulesets: bundle.artifacts.staticRulesets,
    report: summarizeReport(bundle.artifacts.report)
  };
}

export async function activateCompiledBundle(bundle: CompiledBundle, attribution: string): Promise<void> {
  const compiledDir = resolveRepoPath(COMPILED_DIR);
  const activeDir = resolveRepoPath(ACTIVE_ARTIFACT_DIR);
  const staging = join(compiledDir, "staging");
  const previous = join(compiledDir, "previous");
  await rm(staging, { recursive: true, force: true });
  await mkdir(join(staging, "rulesets"), { recursive: true });
  await writeJson(join(staging, "manifest.json"), artifactIndex(bundle), true);
  for (const ruleset of bundle.staticRulesets) {
    await writeJson(join(staging, ruleset.path), ruleset.rules);
  }
  await writeJson(join(staging, "dynamic-rules.json"), bundle.dynamicRules);
  await writeFile(join(staging, "cosmetics.css"), `${bundle.cosmeticCss}\n`, "utf8");
  await writeJson(join(staging, "cosmetics.json"), bundle.cosmetics);
  await writeJson(join(staging, "scriptlets.json"), bundle.scriptlets);
  await writeFile(join(staging, "scriptlet-main.js"), bundle.scriptletMain, "utf8");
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
  try {
    await rename(staging, activeDir);
  } catch (error) {
    try {
      await rename(previous, activeDir);
    } catch {
      // The previous bundle is restored when it is still on disk.
    }
    throw error;
  }
}

export async function restorePreviousBundle(): Promise<boolean> {
  const compiledDir = resolveRepoPath(COMPILED_DIR);
  const activeDir = resolveRepoPath(ACTIVE_ARTIFACT_DIR);
  const previous = join(compiledDir, "previous");
  try {
    await rename(activeDir, join(compiledDir, "failed"));
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : "";
    if (code !== "ENOENT") {
      throw error;
    }
  }
  try {
    await rename(previous, activeDir);
    await rm(join(compiledDir, "failed"), { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}
