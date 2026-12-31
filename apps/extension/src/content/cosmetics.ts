// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

(() => {
const STYLE_ID = "adblock-cosmetic-style";
const STORAGE_KEY = "adblock.state";

type AdblockState = {
  enabled: boolean;
  pausedHosts: string[];
  allowedHosts: string[];
  customFilters: string[];
};

function normalizeHost(value: string): string {
  return value.trim().toLowerCase().replace(/\.$/, "");
}

function hostFromUrl(url: string): string | null {
  try {
    return normalizeHost(new URL(url).hostname);
  } catch {
    return null;
  }
}

function hostCovered(host: string, listed: string[]): boolean {
  return listed.some((entry) => host === entry || host.endsWith(`.${entry}`));
}

function isPaused(state: AdblockState, host: string | null): boolean {
  if (!state.enabled) {
    return true;
  }
  if (host === null) {
    return false;
  }
  return hostCovered(host, state.pausedHosts) || hostCovered(host, state.allowedHosts);
}

async function readState(): Promise<AdblockState> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const value = stored[STORAGE_KEY];
  if (value === undefined || typeof value !== "object" || value === null) {
    return { enabled: true, pausedHosts: [], allowedHosts: [], customFilters: [] };
  }
  const record = value as Partial<AdblockState>;
  return {
    enabled: record.enabled ?? true,
    pausedHosts: record.pausedHosts ?? [],
    allowedHosts: record.allowedHosts ?? [],
    customFilters: record.customFilters ?? []
  };
}

type CosmeticDocument = {
  generic: string[];
  specific: Array<{ selector: string; domains: string[]; excludedDomains: string[]; style: string | null }>;
  exceptions: Array<{ selector: string; domains: string[]; excludedDomains: string[] }>;
  procedural: Array<{ selector: string; domains: string[]; excludedDomains: string[]; isException: boolean }>;
};

function hostMatches(host: string, domains: string[], excluded: string[]): boolean {
  if (excluded.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
    return false;
  }
  if (domains.length === 0) {
    return true;
  }
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function cssForHost(documentModel: CosmeticDocument, host: string): string {
  const excepted = new Set(
    documentModel.exceptions.filter((entry) => hostMatches(host, entry.domains, entry.excludedDomains)).map((entry) => entry.selector)
  );
  const rules: string[] = [];
  for (const selector of documentModel.generic) {
    if (!excepted.has(selector)) {
      rules.push(`${selector} { display: none !important; }`);
    }
  }
  for (const entry of documentModel.specific) {
    if (!hostMatches(host, entry.domains, entry.excludedDomains) || excepted.has(entry.selector)) {
      continue;
    }
    rules.push(`${entry.selector} { ${entry.style ?? "display: none !important;"} }`);
  }
  for (const entry of documentModel.procedural) {
    if (entry.isException || !hostMatches(host, entry.domains, entry.excludedDomains)) {
      continue;
    }
    if (entry.selector.includes(":has(") && !entry.selector.includes(":xpath(") && !entry.selector.includes(":matches-css(")) {
      rules.push(`${entry.selector.replace(/:-abp-has\(/g, ":has(")} { display: none !important; }`);
    }
  }
  return rules.join("\n");
}

function applyCss(css: string): void {
  const existing = document.getElementById(STYLE_ID);
  if (existing) {
    existing.remove();
  }
  if (css.trim() === "") {
    return;
  }
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = css;
  const root = document.documentElement;
  if (root) {
    root.appendChild(style);
  }
}

function hideNode(node: Element | null): void {
  if (node instanceof HTMLElement) {
    node.style.setProperty("display", "none", "important");
  }
}

function matchesCss(node: Element, spec: string): boolean {
  const match = spec.match(/^([^:]+):\s*(.+)$/);
  if (!match) {
    return false;
  }
  const property = (match[1] ?? "").trim();
  const expected = (match[2] ?? "").trim();
  const value = getComputedStyle(node).getPropertyValue(property);
  try {
    return new RegExp(expected).test(value);
  } catch {
    return value.includes(expected);
  }
}

function applyProcedural(documentModel: CosmeticDocument, host: string): void {
  const excepted = new Set(
    documentModel.procedural.filter((entry) => entry.isException && hostMatches(host, entry.domains, entry.excludedDomains)).map((entry) => entry.selector)
  );
  const run = (): void => {
    for (const entry of documentModel.procedural) {
      if (entry.isException || excepted.has(entry.selector) || !hostMatches(host, entry.domains, entry.excludedDomains)) {
        continue;
      }
      const selector = entry.selector;
      if (selector.startsWith(":xpath(") || selector.includes(":xpath(")) {
        const expression = selector.replace(/^:xpath\(/, "").replace(/\)$/, "");
        try {
          const result = document.evaluate(expression, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
          for (let i = 0; i < result.snapshotLength; i += 1) {
            const node = result.snapshotItem(i);
            if (node instanceof Element) {
              hideNode(node);
            }
          }
        } catch {
          continue;
        }
        continue;
      }
      const hasText = selector.match(/^(.*):has-text\((.*)\)$/) ?? selector.match(/^(.*):contains\((.*)\)$/);
      if (hasText) {
        const base = (hasText[1] ?? "*").trim() || "*";
        const needle = (hasText[2] ?? "").replace(/^['"]|['"]$/g, "");
        document.querySelectorAll(base).forEach((node) => {
          if ((node.textContent ?? "").includes(needle)) {
            hideNode(node);
          }
        });
        continue;
      }
      const cssMatch = selector.match(/^(.*):matches-css\((.*)\)$/);
      if (cssMatch) {
        const base = (cssMatch[1] ?? "*").trim() || "*";
        document.querySelectorAll(base).forEach((node) => {
          if (matchesCss(node, cssMatch[2] ?? "")) {
            hideNode(node);
          }
        });
        continue;
      }
      const upward = selector.match(/^(.*):upward\((\d+)\)$/);
      if (upward) {
        const base = (upward[1] ?? "*").trim() || "*";
        const steps = Number(upward[2] ?? "0");
        document.querySelectorAll(base).forEach((node) => {
          let current: Element | null = node;
          for (let i = 0; i < steps && current; i += 1) {
            current = current.parentElement;
          }
          hideNode(current);
        });
      }
    }
  };
  run();
  const observe = (): void => {
    if (!document.documentElement) {
      return;
    }
    new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.documentElement) {
    observe();
  } else {
    document.addEventListener("DOMContentLoaded", observe, { once: true });
  }
}

function emptyDocument(): CosmeticDocument {
  return { generic: [], specific: [], exceptions: [], procedural: [] };
}

async function loadPackagedCosmetics(): Promise<{ document: CosmeticDocument; css: string }> {
  try {
    const [documentResponse, cssResponse] = await Promise.all([
      fetch(chrome.runtime.getURL("artifacts/cosmetics.json")),
      fetch(chrome.runtime.getURL("artifacts/cosmetics.css"))
    ]);
    const documentModel = documentResponse.ok ? ((await documentResponse.json()) as CosmeticDocument) : emptyDocument();
    const css = cssResponse.ok ? await cssResponse.text() : "";
    return {
      document: Array.isArray(documentModel.generic) ? documentModel : emptyDocument(),
      css
    };
  } catch {
    return { document: emptyDocument(), css: "" };
  }
}

async function run(): Promise<void> {
  const state = await readState();
  const host = hostFromUrl(location.href);
  if (host === null || isPaused(state, host)) {
    applyCss("");
    return;
  }
  const packagedLoad = await loadPackagedCosmetics();
  const packaged = packagedLoad.document;
  const fallbackCss = packagedLoad.css;
  const customCss = state.customFilters
    .filter((line) => line.includes("##") && !line.includes("#@#") && !line.includes("#%#") && !line.includes("#?#"))
    .map((line) => {
      const selector = line.slice(line.indexOf("##") + 2).trim();
      const domainText = line.slice(0, line.indexOf("##")).trim().toLowerCase();
      if (selector === "" || selector.startsWith("+js(")) {
        return "";
      }
      if (domainText !== "" && domainText !== host && !host.endsWith(`.${domainText}`)) {
        return "";
      }
      return `${selector} { display: none !important; }`;
    })
    .filter((line) => line !== "")
    .join("\n");
  const generated = packaged.generic.length + packaged.specific.length + packaged.procedural.length > 0 ? cssForHost(packaged, host) : fallbackCss;
  applyCss(`${generated}\n${customCss}`);
  applyProcedural(packaged, host);
}

void run();
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && STORAGE_KEY in changes) {
    void run();
  }
});
})();
