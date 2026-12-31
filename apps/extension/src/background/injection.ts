// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { exceptionHosts, type AdblockState } from "../shared/state.js";

export const COSMETIC_SCRIPT_ID = "adblock-cosmetics";
export const SCRIPTLET_SCRIPT_ID = "adblock-scriptlets";

export function excludeMatchesForHosts(hosts: string[]): string[] {
  const patterns: string[] = [];
  const seen = new Set<string>();
  for (const host of hosts) {
    if (host === "" || seen.has(host)) {
      continue;
    }
    seen.add(host);
    patterns.push(`*://${host}/*`);
    patterns.push(`*://*.${host}/*`);
  }
  return patterns;
}

async function registeredIds(): Promise<Set<string>> {
  const registered = await chrome.scripting.getRegisteredContentScripts({
    ids: [COSMETIC_SCRIPT_ID, SCRIPTLET_SCRIPT_ID]
  });
  return new Set(registered.map((script) => script.id));
}

export async function applyContentScripts(state: AdblockState): Promise<void> {
  const existing = await registeredIds();
  if (existing.size > 0) {
    const ids: string[] = [];
    for (const id of existing) {
      ids.push(id);
    }
    await chrome.scripting.unregisterContentScripts({ ids });
  }
  if (!state.enabled) {
    return;
  }
  const excludeMatches = excludeMatchesForHosts(exceptionHosts(state));
  const matches = ["http://*/*", "https://*/*"];
  const cosmetics: chrome.scripting.RegisteredContentScript = {
    id: COSMETIC_SCRIPT_ID,
    matches,
    js: ["dist/src/content/cosmetics.js"],
    runAt: "document_start",
    allFrames: true,
    persistAcrossSessions: true
  };
  const scriptlets: chrome.scripting.RegisteredContentScript = {
    id: SCRIPTLET_SCRIPT_ID,
    matches,
    js: ["artifacts/scriptlet-main.js"],
    runAt: "document_start",
    allFrames: true,
    persistAcrossSessions: true,
    world: "MAIN"
  };
  if (excludeMatches.length > 0) {
    cosmetics.excludeMatches = excludeMatches;
    scriptlets.excludeMatches = excludeMatches;
  }
  await chrome.scripting.registerContentScripts([cosmetics, scriptlets]);
}
