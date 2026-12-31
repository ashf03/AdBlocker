// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { compileFilterTexts } from "@adblock/engine";
import {
  ACTIVE_ARTIFACT_DIR,
  CUSTOM_FILTERS_PATH,
  downloadAndVerifyCatalog,
  loadCatalog
} from "@adblock/lists";
import { activateCompiledBundle } from "./activate.js";
import { writeRedirectResources } from "./redirect-resources.js";

async function readOptional(path: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : "";
    if (code === "ENOENT") {
      return "";
    }
    throw error;
  }
}

async function publishExtensionArtifacts(): Promise<void> {
  const manifest = JSON.parse(await readFile(`${ACTIVE_ARTIFACT_DIR}/manifest.json`, "utf8"));
  const rules = await readFile(`${ACTIVE_ARTIFACT_DIR}/rulesets/core.json`, "utf8");
  const dynamicRules = await readFile(`${ACTIVE_ARTIFACT_DIR}/dynamic-rules.json`, "utf8");
  const css = await readFile(`${ACTIVE_ARTIFACT_DIR}/cosmetics.css`, "utf8");
  const cosmetics = await readFile(`${ACTIVE_ARTIFACT_DIR}/cosmetics.json`, "utf8");
  const scriptlets = await readFile(`${ACTIVE_ARTIFACT_DIR}/scriptlets.json`, "utf8");
  const scriptletMain = await readFile(`${ACTIVE_ARTIFACT_DIR}/scriptlet-main.js`, "utf8");
  const report = await readFile(`${ACTIVE_ARTIFACT_DIR}/report.json`, "utf8");
  await mkdir("apps/extension/artifacts/rulesets", { recursive: true });
  await writeFile("apps/extension/artifacts/manifest.json", `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  await writeFile("apps/extension/artifacts/rulesets/core.json", rules, "utf8");
  await writeFile("apps/extension/artifacts/dynamic-rules.json", dynamicRules, "utf8");
  await writeFile("apps/extension/artifacts/cosmetics.css", css, "utf8");
  await writeFile("apps/extension/artifacts/cosmetics.json", cosmetics, "utf8");
  await writeFile("apps/extension/artifacts/scriptlets.json", scriptlets, "utf8");
  await writeFile("apps/extension/artifacts/scriptlet-main.js", scriptletMain, "utf8");
  await writeFile("apps/extension/artifacts/report.json", report, "utf8");
  await writeRedirectResources();
}

async function publishDaemonArtifacts(): Promise<void> {
  const hostnames = await readFile(`${ACTIVE_ARTIFACT_DIR}/hostnames.json`, "utf8");
  await mkdir("var/daemon", { recursive: true });
  await writeFile("var/daemon/hostnames.json", hostnames, "utf8");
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
