// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { compileFilterTexts } from "@adblock/engine";
import {
  ACTIVE_ARTIFACT_DIR,
  CUSTOM_FILTERS_PATH,
  downloadAndVerifyCatalog,
  loadCatalog,
  resolveRepoPath
} from "@adblock/lists";
import { activateCompiledBundle } from "./activate.js";
import { writeRedirectResources } from "./redirect-resources.js";

async function readOptional(path: string): Promise<string> {
  try {
    return await readFile(resolveRepoPath(path), "utf8");
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : "";
    if (code === "ENOENT") {
      return "";
    }
    throw error;
  }
}

async function publishExtensionArtifacts(): Promise<void> {
  const activeDir = resolveRepoPath(ACTIVE_ARTIFACT_DIR);
  const artifactDir = resolveRepoPath("apps/extension/artifacts");
  const manifest = JSON.parse(await readFile(`${activeDir}/manifest.json`, "utf8"));
  const rules = await readFile(`${activeDir}/rulesets/core.json`, "utf8");
  const dynamicRules = await readFile(`${activeDir}/dynamic-rules.json`, "utf8");
  const css = await readFile(`${activeDir}/cosmetics.css`, "utf8");
  const cosmetics = await readFile(`${activeDir}/cosmetics.json`, "utf8");
  const scriptlets = await readFile(`${activeDir}/scriptlets.json`, "utf8");
  const scriptletMain = await readFile(`${activeDir}/scriptlet-main.js`, "utf8");
  const report = await readFile(`${activeDir}/report.json`, "utf8");
  await mkdir(`${artifactDir}/rulesets`, { recursive: true });
  await writeFile(`${artifactDir}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  await writeFile(`${artifactDir}/rulesets/core.json`, rules, "utf8");
  await writeFile(`${artifactDir}/dynamic-rules.json`, dynamicRules, "utf8");
  await writeFile(`${artifactDir}/cosmetics.css`, css, "utf8");
  await writeFile(`${artifactDir}/cosmetics.json`, cosmetics, "utf8");
  await writeFile(`${artifactDir}/scriptlets.json`, scriptlets, "utf8");
  await writeFile(`${artifactDir}/scriptlet-main.js`, scriptletMain, "utf8");
  await writeFile(`${artifactDir}/report.json`, report, "utf8");
  await writeRedirectResources();
}

async function publishDaemonArtifacts(): Promise<void> {
  const hostnames = await readFile(`${resolveRepoPath(ACTIVE_ARTIFACT_DIR)}/hostnames.json`, "utf8");
  const daemonDir = resolveRepoPath("var/daemon");
  await mkdir(daemonDir, { recursive: true });
  await writeFile(`${daemonDir}/hostnames.json`, hostnames, "utf8");
}

async function main(): Promise<void> {
  const catalog = await loadCatalog();
  const verified = catalog.lists.length === 0 ? [] : await downloadAndVerifyCatalog(catalog);
  const customFilters = await readOptional(CUSTOM_FILTERS_PATH);
  const texts = [...verified.map((entry) => entry.text), customFilters].filter((text) => text.trim() !== "");
  const bundle = compileFilterTexts(texts);
  await activateCompiledBundle(bundle);
  await publishExtensionArtifacts();
  await publishDaemonArtifacts();
  const quota = bundle.artifacts.report.quota;
  process.stdout.write(
    `activated ${bundle.artifacts.report.acceptedNetwork} network rules, ${bundle.artifacts.report.acceptedHostnames} hostnames, and ${bundle.artifacts.report.rejected.length} rejected lines\n`
  );
  process.stdout.write(
    `quota static ${quota.staticUsed}/${quota.staticLimit}, dynamic ${quota.dynamicUsed}/${quota.dynamicLimit}, regex ${quota.staticRegexUsed + quota.dynamicRegexUsed}, redirected to DNS ${quota.redirectedToDns}\n`
  );
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "list compilation failed";
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
