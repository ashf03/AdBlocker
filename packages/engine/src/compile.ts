// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { CHROMIUM_DNR_LIMITS, COMPILED_ARTIFACT_VERSION, COMPILE_QUOTAS } from "./limits.js";
import type {
  CompileReport,
  CompiledArtifacts,
  CosmeticFilter,
  HostnameRule,
  NetworkFilter,
  ScriptletFilter
} from "./model.js";
import { mergeParsedLists, parseFilterList, type ParsedList } from "./parse.js";
import { sortFiltersByValue } from "./priority.js";

export type DnrRule = {
  id: number;
  priority: number;
  action: { type: "block" | "allow" };
  condition: {
    urlFilter?: string;
    regexFilter?: string;
    initiatorDomains?: string[];
    excludedInitiatorDomains?: string[];
    resourceTypes?: string[];
    domainType?: "thirdParty" | "firstParty";
  };
};

export type CompileQuotaOverride = {
  staticRules?: number;
  dynamicRules?: number;
  staticRegexRules?: number;
  dynamicRegexRules?: number;
};

export type CompiledBundle = {
  artifacts: CompiledArtifacts;
  dnrRules: DnrRule[];
  dynamicRules: DnrRule[];
  hostnameDocument: {
    version: number;
    generatedAt: string;
    hostnames: HostnameRule[];
  };
  cosmeticCss: string;
  scriptlets: ScriptletFilter[];
};

function cosmeticCss(filters: CosmeticFilter[]): string {
  const lines: string[] = [];
  for (const filter of filters) {
    if (filter.isException || filter.isProcedural || filter.domains.length > 0) {
      continue;
    }
    lines.push(`${filter.selector} { display: none !important; }`);
  }
  return lines.join("\n");
}

function toDnrRule(filter: NetworkFilter, id: number): DnrRule | { reason: string } {
  if (filter.isRegex) {
    const regexFilter = filter.pattern.slice(1, -1);
    if (Buffer.byteLength(regexFilter, "utf8") > CHROMIUM_DNR_LIMITS.maxRegexRuleBytes) {
      return { reason: "regular expression exceeds the Chromium compiled size limit" };
    }
    return {
      id,
      priority: filter.important ? 1000 : filter.isException ? 100 : 1,
      action: { type: filter.isException ? "allow" : "block" },
      condition: {
        regexFilter,
        ...(filter.domains.length > 0 ? { initiatorDomains: filter.domains } : {}),
        ...(filter.excludedDomains.length > 0 ? { excludedInitiatorDomains: filter.excludedDomains } : {}),
        ...(filter.resourceTypes.length > 0 ? { resourceTypes: filter.resourceTypes } : {}),
        ...(filter.thirdParty === true ? { domainType: "thirdParty" as const } : {}),
        ...(filter.thirdParty === false ? { domainType: "firstParty" as const } : {})
      }
    };
  }

  return {
    id,
    priority: filter.important ? 1000 : filter.isException ? 100 : 1,
    action: { type: filter.isException ? "allow" : "block" },
    condition: {
      urlFilter: filter.pattern,
      ...(filter.domains.length > 0 ? { initiatorDomains: filter.domains } : {}),
      ...(filter.excludedDomains.length > 0 ? { excludedInitiatorDomains: filter.excludedDomains } : {}),
      ...(filter.resourceTypes.length > 0 ? { resourceTypes: filter.resourceTypes } : {}),
      ...(filter.thirdParty === true ? { domainType: "thirdParty" as const } : {}),
      ...(filter.thirdParty === false ? { domainType: "firstParty" as const } : {})
    }
  };
}

function uniqueHostnames(rules: HostnameRule[]): HostnameRule[] {
  const seen = new Set<string>();
  const out: HostnameRule[] = [];
  for (const rule of rules) {
    const key = `${rule.isException ? "@@" : ""}${rule.wildcard ? "*." : ""}${rule.hostname}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    out.push(rule);
  }
  return out;
}

function hostnameFromFilter(filter: NetworkFilter): HostnameRule | null {
  if (!filter.hostnameAnchor || filter.isRegex) {
    return null;
  }
  const host = filter.pattern.slice(2).split(/[\^\/\*$]/)[0]?.toLowerCase() ?? "";
  if (host === "") {
    return null;
  }
  return { hostname: host, wildcard: false, isException: filter.isException };
}

export function compileParsedList(
  parsed: ParsedList,
  generatedAt = new Date().toISOString(),
  quotaOverride: CompileQuotaOverride = {}
): CompiledBundle {
  const staticLimit = quotaOverride.staticRules ?? COMPILE_QUOTAS.staticRules;
  const dynamicLimit = Math.max(
    0,
    (quotaOverride.dynamicRules ?? COMPILE_QUOTAS.dynamicRules) - COMPILE_QUOTAS.reservedDynamicRulesForUserFilters
  );
  const staticRegexLimit = quotaOverride.staticRegexRules ?? COMPILE_QUOTAS.staticRegexRules;
  const dynamicRegexLimit = quotaOverride.dynamicRegexRules ?? COMPILE_QUOTAS.dynamicRegexRules;

  const rejected = [...parsed.rejected];
  const dnrRules: DnrRule[] = [];
  const dynamicRules: DnrRule[] = [];
  const dnsFallback: HostnameRule[] = [];
  let staticRegexUsed = 0;
  let dynamicRegexUsed = 0;
  let redirectedToDns = 0;
  let nextStaticId = 1;
  let nextDynamicId = 1;

  for (const filter of sortFiltersByValue(parsed.network)) {
    const wantsStatic = dnrRules.length < staticLimit && (!filter.isRegex || staticRegexUsed < staticRegexLimit);
    const wantsDynamic =
      !wantsStatic && dynamicRules.length < dynamicLimit && (!filter.isRegex || dynamicRegexUsed < dynamicRegexLimit);

    if (!wantsStatic && !wantsDynamic) {
      const hostname = hostnameFromFilter(filter);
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

    const rule = toDnrRule(filter, wantsStatic ? nextStaticId : nextDynamicId);
    if ("reason" in rule) {
      rejected.push({ raw: filter.raw, reason: rule.reason });
      continue;
    }

    if (wantsStatic) {
      dnrRules.push(rule);
      nextStaticId += 1;
      if (filter.isRegex) {
        staticRegexUsed += 1;
      }
    } else {
      dynamicRules.push(rule);
      nextDynamicId += 1;
      if (filter.isRegex) {
        dynamicRegexUsed += 1;
      }
    }
  }

  const hostnames = uniqueHostnames([...parsed.hostnames, ...dnsFallback]);
  const css = cosmeticCss(parsed.cosmetic);
  const report: CompileReport = {
    acceptedNetwork: dnrRules.length + dynamicRules.length,
    acceptedCosmetic: parsed.cosmetic.length,
    acceptedScriptlets: parsed.scriptlets.length,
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
    }
  };

  const artifacts: CompiledArtifacts = {
    version: COMPILED_ARTIFACT_VERSION,
    generatedAt,
    staticRulesets: [
      {
        id: "core",
        enabled: true,
        path: "rulesets/core.json"
      }
    ],
    cosmeticCss: css,
    scriptlets: parsed.scriptlets,
    hostnames,
    report
  };

  return {
    artifacts,
    dnrRules,
    dynamicRules,
    hostnameDocument: {
      version: COMPILED_ARTIFACT_VERSION,
      generatedAt,
      hostnames
    },
    cosmeticCss: css,
    scriptlets: parsed.scriptlets
  };
}

export function compileFilterTexts(
  texts: string[],
  generatedAt = new Date().toISOString(),
  quotaOverride: CompileQuotaOverride = {}
): CompiledBundle {
  return compileParsedList(mergeParsedLists(texts.map((text) => parseFilterList(text))), generatedAt, quotaOverride);
}
