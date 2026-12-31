// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export type ArtifactManifest = {
  version: number;
  generatedAt: string;
  cosmeticCss: string;
  lists?: Array<{ title: string | null; version: string | null }>;
  report: {
    acceptedNetwork: number;
    acceptedCosmetic: number;
    acceptedScriptlets?: number;
    acceptedHostnames: number;
    rejected: Array<{ raw: string; reason: string }>;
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

export async function loadPackagedArtifacts(): Promise<{
  manifest: ArtifactManifest;
  css: string;
  cosmetics: CosmeticDocument;
  rules: unknown[];
  dynamicRules: chrome.declarativeNetRequest.Rule[];
}> {
  const [manifestResponse, cssResponse, cosmeticsResponse, rulesResponse, dynamicResponse] = await Promise.all([
    fetch(chrome.runtime.getURL("artifacts/manifest.json")),
    fetch(chrome.runtime.getURL("artifacts/cosmetics.css")),
    fetch(chrome.runtime.getURL("artifacts/cosmetics.json")),
    fetch(chrome.runtime.getURL("artifacts/rulesets/core.json")),
    fetch(chrome.runtime.getURL("artifacts/dynamic-rules.json"))
  ]);
  if (!manifestResponse.ok || !cssResponse.ok || !cosmeticsResponse.ok || !rulesResponse.ok || !dynamicResponse.ok) {
    throw new Error("packaged compiled artifacts are missing");
  }
  return {
    manifest: (await manifestResponse.json()) as ArtifactManifest,
    css: await cssResponse.text(),
    cosmetics: (await cosmeticsResponse.json()) as CosmeticDocument,
    rules: (await rulesResponse.json()) as unknown[],
    dynamicRules: (await dynamicResponse.json()) as chrome.declarativeNetRequest.Rule[]
  };
}
