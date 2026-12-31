// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export type StaticRulesetRef = {
  id: string;
  enabled: boolean;
  path: string;
  ruleCount: number;
};

export type ArtifactManifest = {
  version: number;
  generatedAt: string;
  lists?: Array<{
    title: string | null;
    version: string | null;
    attribution?: string | null;
    license?: string | null;
  }>;
  staticRulesets: StaticRulesetRef[];
  report: {
    acceptedNetwork: number;
    acceptedCosmetic: number;
    acceptedScriptlets?: number;
    acceptedHostnames: number;
    rejectedCount?: number;
    rejected?: Array<{ raw: string; reason: string }>;
    quota?: {
      staticUsed: number;
      staticLimit: number;
      dynamicUsed: number;
      dynamicLimit: number;
      redirectedToDns: number;
    };
  };
};

export type CosmeticDocument = {
  generic: string[];
  specific: Array<{ selector: string; domains: string[]; excludedDomains: string[]; style: string | null }>;
  exceptions: Array<{ selector: string; domains: string[]; excludedDomains: string[] }>;
  procedural: Array<{ selector: string; domains: string[]; excludedDomains: string[]; isException: boolean }>;
};

async function readJson<T>(path: string): Promise<T> {
  const response = await fetch(chrome.runtime.getURL(path));
  if (!response.ok) {
    throw new Error(`packaged compiled artifact ${path} is missing`);
  }
  return (await response.json()) as T;
}

export async function loadArtifactManifest(): Promise<ArtifactManifest> {
  const manifest = await readJson<ArtifactManifest>("artifacts/manifest.json");
  if (!Array.isArray(manifest.staticRulesets) || manifest.staticRulesets.length === 0) {
    manifest.staticRulesets = [{ id: "core", enabled: true, path: "rulesets/core.json", ruleCount: 0 }];
  }
  return manifest;
}

export async function loadPackagedArtifacts(): Promise<{
  manifest: ArtifactManifest;
  css: string;
  cosmetics: CosmeticDocument;
  dynamicRules: chrome.declarativeNetRequest.Rule[];
}> {
  const [manifest, cssResponse, cosmetics, dynamicRules] = await Promise.all([
    loadArtifactManifest(),
    fetch(chrome.runtime.getURL("artifacts/cosmetics.css")),
    readJson<CosmeticDocument>("artifacts/cosmetics.json"),
    readJson<chrome.declarativeNetRequest.Rule[]>("artifacts/dynamic-rules.json")
  ]);
  if (!cssResponse.ok) {
    throw new Error("packaged compiled artifacts are missing");
  }
  return {
    manifest,
    css: await cssResponse.text(),
    cosmetics,
    dynamicRules
  };
}

export function rejectedCount(report: ArtifactManifest["report"]): number {
  if (typeof report.rejectedCount === "number") {
    return report.rejectedCount;
  }
  return Array.isArray(report.rejected) ? report.rejected.length : 0;
}
