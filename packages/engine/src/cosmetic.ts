// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import type { CosmeticDocument, CosmeticFilter } from "./model.js";

function hostMatches(host: string, domains: string[], excluded: string[]): boolean {
  if (excluded.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
    return false;
  }
  if (domains.length === 0) {
    return true;
  }
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export function compileCosmetics(filters: CosmeticFilter[]): { css: string; document: CosmeticDocument } {
  const document: CosmeticDocument = { generic: [], specific: [], exceptions: [], procedural: [] };
  for (const filter of filters) {
    if (filter.isProcedural) {
      document.procedural.push({
        selector: filter.selector,
        domains: filter.domains,
        excludedDomains: filter.excludedDomains,
        isException: filter.isException
      });
      continue;
    }
    if (filter.isException) {
      document.exceptions.push({
        selector: filter.selector,
        domains: filter.domains,
        excludedDomains: filter.excludedDomains
      });
      continue;
    }
    if (filter.domains.length === 0 && filter.excludedDomains.length === 0) {
      document.generic.push(filter.selector);
      continue;
    }
    document.specific.push({
      selector: filter.selector,
      domains: filter.domains,
      excludedDomains: filter.excludedDomains,
      style: filter.style
    });
  }

  const css = document.generic.map((selector) => `${selector} { display: none !important; }`).join("\n");
  return { css, document };
}

export function cssForHost(document: CosmeticDocument, host: string): string {
  const excepted = new Set(
    document.exceptions.filter((entry) => hostMatches(host, entry.domains, entry.excludedDomains)).map((entry) => entry.selector)
  );
  const rules: string[] = [];
  for (const selector of document.generic) {
    if (!excepted.has(selector)) {
      rules.push(`${selector} { display: none !important; }`);
    }
  }
  for (const entry of document.specific) {
    if (!hostMatches(host, entry.domains, entry.excludedDomains) || excepted.has(entry.selector)) {
      continue;
    }
    rules.push(`${entry.selector} { ${entry.style ?? "display: none !important;"} }`);
  }
  return rules.join("\n");
}

export function proceduralForHost(document: CosmeticDocument, host: string): CosmeticDocument["procedural"] {
  return document.procedural.filter((entry) => !entry.isException && hostMatches(host, entry.domains, entry.excludedDomains));
}
