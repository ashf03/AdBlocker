// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { CHROMIUM_DNR_LIMITS, COMPILED_ARTIFACT_VERSION, COMPILE_QUOTAS } from "./limits.js";
import type {
  CompileReport,
  CompiledArtifacts,
  CosmeticDocument,
  HostnameRule,
  ListMetadata,
  NetworkFilter,
  ScriptletFilter
} from "./model.js";
import { compileCosmetics } from "./cosmetic.js";
import { hostnameFromNetwork, mergeParsedLists, parseFilterList, type ParsedList } from "./parse.js";
import { sortFiltersByValue } from "./priority.js";
import { redirectPath } from "./redirects.js";
import { scriptletLibrarySource } from "./scriptlets.js";

export type DnrRule = {
  id: number;
  priority: number;
  action: {
    type: "block" | "allow" | "allowAllRequests" | "redirect";
    redirect?: { extensionPath: string };
  };
  condition: {
    urlFilter?: string;
    regexFilter?: string;
    initiatorDomains?: string[];
    excludedInitiatorDomains?: string[];
    requestDomains?: string[];
    excludedRequestDomains?: string[];
    resourceTypes?: string[];
    domainType?: "thirdParty" | "firstParty";
    isUrlFilterCaseSensitive?: boolean;
  };
};

export type CompileQuotaOverride = {
  staticRules?: number;
  dynamicRules?: number;
  staticRegexRules?: number;
  dynamicRegexRules?: number;
};

export type StaticRulesetChunk = {
  id: string;
  enabled: boolean;
  path: string;
  ruleCount: number;
  rules: DnrRule[];
};

export type CompiledBundle = {
  artifacts: CompiledArtifacts;
  dnrRules: DnrRule[];
  staticRulesets: StaticRulesetChunk[];
  dynamicRules: DnrRule[];
  hostnameDocument: {
    version: number;
    generatedAt: string;
    hostnames: HostnameRule[];
  };
  cosmeticCss: string;
  cosmetics: CosmeticDocument;
  scriptlets: ScriptletFilter[];
  scriptletMain: string;
};

function fnv1a(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % 2000000000 + 1;
}

function stableId(raw: string, used: Set<number>): number {
  let id = fnv1a(raw);
  while (used.has(id)) {
    id = id === 2000000000 ? 1 : id + 1;
  }
  used.add(id);
  return id;
}

function compiledRegex(filter: NetworkFilter): string {
  const body = filter.pattern.slice(1, -1);
  return filter.matchCase ? body : `(?i)${body}`;
}

function toDnrRule(filter: NetworkFilter, id: number): DnrRule | { reason: string } {
  if (filter.isRegex) {
    const regexFilter = compiledRegex(filter);
    if (new TextEncoder().encode(regexFilter).length > CHROMIUM_DNR_LIMITS.maxRegexRuleBytes) {
      return { reason: "regular expression exceeds the Chromium compiled size limit" };
    }
  }

  let action: DnrRule["action"];
  if (filter.isException && filter.document) {
    action = { type: "allowAllRequests" };
  } else if (filter.redirect) {
    const resource = filter.redirect.split(":")[0]?.trim() ?? "";
    const path = redirectPath(resource);
    if (!path) {
      return { reason: `redirect resource ${filter.redirect} is not bundled` };
    }
    action = { type: "redirect", redirect: { extensionPath: path } };
  } else {
    action = { type: filter.isException ? "allow" : "block" };
  }

  const resourceTypes =
    action.type === "allowAllRequests" ? ["main_frame", "sub_frame"] : filter.resourceTypes.length > 0 ? filter.resourceTypes : undefined;

  return {
    id,
    priority: filter.important ? 1000 : filter.isException ? 100 : 1,
    action,
    condition: {
      ...(filter.isRegex ? { regexFilter: compiledRegex(filter) } : { urlFilter: filter.pattern }),
      ...(filter.matchCase && !filter.isRegex ? { isUrlFilterCaseSensitive: true } : {}),
      ...(filter.domains.length > 0 ? { initiatorDomains: filter.domains } : {}),
      ...(filter.excludedDomains.length > 0 ? { excludedInitiatorDomains: filter.excludedDomains } : {}),
      ...(filter.requestDomains.length > 0 ? { requestDomains: filter.requestDomains } : {}),
      ...(filter.excludedRequestDomains.length > 0 ? { excludedRequestDomains: filter.excludedRequestDomains } : {}),
      ...(resourceTypes ? { resourceTypes } : {}),
      ...(filter.thirdParty === true ? { domainType: "thirdParty" as const } : {}),
      ...(filter.thirdParty === false ? { domainType: "firstParty" as const } : {})
    }
  };
}

export function splitStaticRulesets(rules: DnrRule[], rulesetSize = COMPILE_QUOTAS.staticRulesetSize): StaticRulesetChunk[] {
  const chunks: StaticRulesetChunk[] = [];
  const size = Math.max(1, rulesetSize);
  if (rules.length === 0) {
    return [{ id: "core", enabled: true, path: "rulesets/core.json", ruleCount: 0, rules: [] }];
  }
  for (let offset = 0; offset < rules.length; offset += size) {
    const slice: DnrRule[] = [];
    const end = Math.min(rules.length, offset + size);
    for (let index = offset; index < end; index += 1) {
      const rule = rules[index];
      if (rule) {
        slice.push(rule);
      }
    }
    const ordinal = chunks.length;
    chunks.push({
      id: ordinal === 0 ? "core" : `static-${ordinal}`,
      enabled: ordinal === 0,
      path: ordinal === 0 ? "rulesets/core.json" : `rulesets/static-${ordinal}.json`,
      ruleCount: slice.length,
      rules: slice
    });
  }
  return chunks;
}

function uniqueHostnames(rules: HostnameRule[]): HostnameRule[] {
  const seen = new Set<string>();
  const out: HostnameRule[] = [];
  for (const rule of rules) {
    const key = `${rule.isException ? "@@" : ""}${rule.wildcard ? "*." : ""}${rule.cname ? "cname:" : ""}${rule.hostname}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    out.push(rule);
  }
  return out;
}

function compileScriptletMain(scriptlets: ScriptletFilter[]): string {
  return `${scriptletLibrarySource()}
(() => {
  const host = location.hostname.toLowerCase();
  const rules = ${JSON.stringify(scriptlets)};
  const matches = (domains, excluded) => {
    if (excluded.some((domain) => host === domain || host.endsWith("." + domain))) return false;
    if (domains.length === 0) return true;
    return domains.some((domain) => host === domain || host.endsWith("." + domain));
  };
  const excepted = new Set();
  for (const rule of rules) {
    if (!rule.isException || !matches(rule.domains, rule.excludedDomains)) continue;
    excepted.add(rule.name + "\\0" + rule.args.join("\\0"));
  }
  for (const rule of rules) {
    if (rule.isException || !matches(rule.domains, rule.excludedDomains)) continue;
    if (excepted.has(rule.name + "\\0" + rule.args.join("\\0"))) continue;
    const fn = window.__adblockScriptlets && window.__adblockScriptlets[rule.name];
    if (typeof fn === "function") fn(...rule.args);
  }
})();
`;
}

export function compileParsedList(
  parsed: ParsedList,
  generatedAt = new Date().toISOString(),
  quotaOverride: CompileQuotaOverride = {},
  lists: ListMetadata[] = [parsed.metadata]
): CompiledBundle {
  const staticLimit = quotaOverride.staticRules ?? COMPILE_QUOTAS.staticRules;
  const dynamicLimit = Math.max(
    0,
    (quotaOverride.dynamicRules ?? COMPILE_QUOTAS.dynamicRules) - COMPILE_QUOTAS.reservedDynamicRulesForUserFilters
  );
  const staticRegexLimit = quotaOverride.staticRegexRules ?? COMPILE_QUOTAS.staticRegexRules;
  const dynamicRegexLimit = quotaOverride.dynamicRegexRules ?? COMPILE_QUOTAS.dynamicRegexRules;

  const rejected = parsed.rejected.slice();
  const dnrRules: DnrRule[] = [];
  const dynamicRules: DnrRule[] = [];
  const dnsFallback: HostnameRule[] = [];
  const usedIds = new Set<number>();
  let staticRegexUsed = 0;
  let dynamicRegexUsed = 0;
  let redirectedToDns = 0;

  for (const filter of sortFiltersByValue(parsed.network)) {
    const wantsStatic = dnrRules.length < staticLimit && (!filter.isRegex || staticRegexUsed < staticRegexLimit);
    const wantsDynamic =
      !wantsStatic && dynamicRules.length < dynamicLimit && (!filter.isRegex || dynamicRegexUsed < dynamicRegexLimit);

    if (!wantsStatic && !wantsDynamic) {
      const hostname = hostnameFromNetwork(filter);
      if (hostname) {
        dnsFallback.push(hostname);
        redirectedToDns += 1;
        rejected.push({
          raw: filter.raw,
          reason: "declarativeNetRequest quotas are exhausted, and the hostname was kept for DNS enforcement"
        });
        continue;
      }
      rejected.push({
        raw: filter.raw,
        reason: filter.isRegex
          ? "regular expression declarativeNetRequest quota is exhausted"
          : "static and dynamic declarativeNetRequest quotas are exhausted"
      });
      continue;
    }

    const rule = toDnrRule(filter, stableId(`${wantsStatic ? "s" : "d"}:${filter.raw}`, usedIds));
    if ("reason" in rule) {
      rejected.push({ raw: filter.raw, reason: rule.reason });
      continue;
    }

    if (wantsStatic) {
      dnrRules.push(rule);
      if (filter.isRegex) staticRegexUsed += 1;
    } else {
      dynamicRules.push(rule);
      if (filter.isRegex) dynamicRegexUsed += 1;
    }
  }

  const hostnames = uniqueHostnames(parsed.hostnames.concat(dnsFallback));
  const cosmetics = compileCosmetics(parsed.cosmetic);
  const scriptlets = parsed.scriptlets;
  const staticRulesets = splitStaticRulesets(dnrRules);
  const report: CompileReport = {
    acceptedNetwork: dnrRules.length + dynamicRules.length,
    acceptedCosmetic: parsed.cosmetic.length,
    acceptedScriptlets: scriptlets.length,
    acceptedHostnames: hostnames.length,
    rejected,
    staticRuleCount: dnrRules.length,
    dynamicRuleCount: dynamicRules.length,
    regexRuleCount: staticRegexUsed + dynamicRegexUsed,
    quota: {
      staticUsed: dnrRules.length,
      staticLimit,
      dynamicUsed: dynamicRules.length,
      dynamicLimit,
      staticRegexUsed,
      staticRegexLimit,
      dynamicRegexUsed,
      dynamicRegexLimit,
      sessionReserved: COMPILE_QUOTAS.reservedSessionRulesForPolicy,
      redirectedToDns
    },
    lists
  };

  return {
    artifacts: {
      version: COMPILED_ARTIFACT_VERSION,
      generatedAt,
      lists,
      staticRulesets: staticRulesets.map((ruleset) => ({
        id: ruleset.id,
        enabled: ruleset.enabled,
        path: ruleset.path,
        ruleCount: ruleset.ruleCount
      })),
      report
    },
    dnrRules,
    staticRulesets,
    dynamicRules,
    hostnameDocument: {
      version: COMPILED_ARTIFACT_VERSION,
      generatedAt,
      hostnames
    },
    cosmeticCss: cosmetics.css,
    cosmetics: cosmetics.document,
    scriptlets,
    scriptletMain: compileScriptletMain(scriptlets)
  };
}

export function compileFilterTexts(
  texts: string[],
  generatedAt = new Date().toISOString(),
  quotaOverride: CompileQuotaOverride = {}
): CompiledBundle {
  const parsedLists = texts.map((text) => parseFilterList(text));
  return compileParsedList(
    mergeParsedLists(parsedLists),
    generatedAt,
    quotaOverride,
    parsedLists.map((list) => list.metadata)
  );
}
