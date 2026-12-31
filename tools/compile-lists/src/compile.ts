// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { compileFilterTexts, type ListMetadata } from "@adblock/engine";
import {
  ACTIVE_ARTIFACT_DIR,
  CATALOG_PATH,
  CUSTOM_FILTERS_PATH,
  downloadAndVerifyCatalog,
  loadCatalog,
  renderAttribution,
  resolveRepoPath,
  type VerifiedList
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

function catalogMetadata(verified: VerifiedList[]): ListMetadata[] {
  return verified.map((entry) => ({
    id: entry.record.id,
    title: entry.header.title ?? entry.record.title,
    version: entry.header.version,
    expires: entry.header.expires,
    homepage: entry.record.homepageUrl,
    license: entry.record.license,
    licenseUrl: entry.record.licenseUrl,
    attribution: entry.record.attribution,
    sourceUrl: entry.record.sourceUrl,
    category: entry.record.category
  }));
}

async function copyRulesets(activeDir: string, artifactDir: string): Promise<void> {
  const sourceDir = `${activeDir}/rulesets`;
  const targetDir = `${artifactDir}/rulesets`;
  await rm(targetDir, { recursive: true, force: true });
  await mkdir(targetDir, { recursive: true });
  for (const name of await readdir(sourceDir)) {
    await writeFile(`${targetDir}/${name}`, await readFile(`${sourceDir}/${name}`));
  }
}

async function publishExtensionManifest(rulesets: Array<{ id: string; enabled: boolean; path: string }>): Promise<void> {
  const manifestPath = resolveRepoPath("apps/extension/manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    declarative_net_request?: { rule_resources?: Array<{ id: string; enabled: boolean; path: string }> };
  };
  manifest.declarative_net_request = {
    rule_resources: rulesets.map((ruleset) => ({
      id: ruleset.id,
      enabled: ruleset.enabled,
      path: `artifacts/${ruleset.path}`
    }))
  };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function publishExtensionArtifacts(): Promise<void> {
  const activeDir = resolveRepoPath(ACTIVE_ARTIFACT_DIR);
  const artifactDir = resolveRepoPath("apps/extension/artifacts");
  const manifest = JSON.parse(await readFile(`${activeDir}/manifest.json`, "utf8")) as {
    staticRulesets: Array<{ id: string; enabled: boolean; path: string }>;
  };
  const dynamicRules = await readFile(`${activeDir}/dynamic-rules.json`, "utf8");
  const css = await readFile(`${activeDir}/cosmetics.css`, "utf8");
  const cosmetics = await readFile(`${activeDir}/cosmetics.json`, "utf8");
  const scriptlets = await readFile(`${activeDir}/scriptlets.json`, "utf8");
  const scriptletMain = await readFile(`${activeDir}/scriptlet-main.js`, "utf8");
  const report = await readFile(`${activeDir}/report.json`, "utf8");
  const attribution = await readFile(`${activeDir}/ATTRIBUTION.txt`, "utf8");
  await mkdir(artifactDir, { recursive: true });
  await writeFile(`${artifactDir}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  await copyRulesets(activeDir, artifactDir);
  await writeFile(`${artifactDir}/dynamic-rules.json`, dynamicRules, "utf8");
  await writeFile(`${artifactDir}/cosmetics.css`, css, "utf8");
  await writeFile(`${artifactDir}/cosmetics.json`, cosmetics, "utf8");
  await writeFile(`${artifactDir}/scriptlets.json`, scriptlets, "utf8");
  await writeFile(`${artifactDir}/scriptlet-main.js`, scriptletMain, "utf8");
  await writeFile(`${artifactDir}/report.json`, report, "utf8");
  await writeFile(`${artifactDir}/ATTRIBUTION.txt`, attribution, "utf8");
  await writeFile(`${artifactDir}/catalog.json`, await readFile(resolveRepoPath(CATALOG_PATH)));
  await writeRedirectResources();
  await publishExtensionManifest(manifest.staticRulesets);
}

async function publishDaemonArtifacts(): Promise<void> {
  const hostnames = await readFile(`${resolveRepoPath(ACTIVE_ARTIFACT_DIR)}/hostnames.json`, "utf8");
  const daemonDir = resolveRepoPath("var/daemon");
  await mkdir(daemonDir, { recursive: true });
  await writeFile(`${daemonDir}/hostnames.json`, hostnames, "utf8");
}

async function readEnabledListIds(): Promise<string[] | undefined> {
  const raw = await readOptional("var/subscriptions.json");
  if (raw.trim() === "") {
    return undefined;
  }
  const parsed = JSON.parse(raw) as { enabledListIds?: unknown };
  if (!Array.isArray(parsed.enabledListIds)) {
    return undefined;
  }
  return parsed.enabledListIds.filter((id): id is string => typeof id === "string" && id !== "");
}

async function main(): Promise<void> {
  const catalog = await loadCatalog();
  const enabledIds = await readEnabledListIds();
  const verified = await downloadAndVerifyCatalog(catalog, "var/lists", {
    force: process.env.FORCE_LIST_UPDATE === "1",
    ...(enabledIds === undefined ? {} : { enabledIds })
  });
  const customFilters = await readOptional(CUSTOM_FILTERS_PATH);
  const texts = [...verified.map((entry) => entry.text), customFilters].filter((text) => text.trim() !== "");
  const bundle = compileFilterTexts(texts);
  const lists = catalogMetadata(verified);
  bundle.artifacts.lists = lists;
  bundle.artifacts.report.lists = lists;
  const attribution = renderAttribution(catalog, verified);
  await activateCompiledBundle(bundle, attribution);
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
