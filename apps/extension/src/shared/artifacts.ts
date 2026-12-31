// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export type ArtifactManifest = {
  version: number;
  generatedAt: string;
  cosmeticCss: string;
  report: {
    acceptedNetwork: number;
    acceptedCosmetic: number;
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

export async function loadPackagedArtifacts(): Promise<{
  manifest: ArtifactManifest;
  css: string;
  rules: unknown[];
  dynamicRules: chrome.declarativeNetRequest.Rule[];
}> {
  const [manifestResponse, cssResponse, rulesResponse, dynamicResponse] = await Promise.all([
    fetch(chrome.runtime.getURL("artifacts/manifest.json")),
    fetch(chrome.runtime.getURL("artifacts/cosmetics.css")),
    fetch(chrome.runtime.getURL("artifacts/rulesets/core.json")),
    fetch(chrome.runtime.getURL("artifacts/dynamic-rules.json"))
  ]);
  if (!manifestResponse.ok || !cssResponse.ok || !rulesResponse.ok || !dynamicResponse.ok) {
    throw new Error("packaged compiled artifacts are missing");
  }
  return {
    manifest: (await manifestResponse.json()) as ArtifactManifest,
    css: await cssResponse.text(),
    rules: (await rulesResponse.json()) as unknown[],
    dynamicRules: (await dynamicResponse.json()) as chrome.declarativeNetRequest.Rule[]
  };
}
