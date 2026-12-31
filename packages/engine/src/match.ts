// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import type { NetworkFilter, ResourceType } from "./model.js";

export type MatchRequest = {
  url: string;
  type: ResourceType;
  initiator?: string;
};

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function domainMatches(host: string, domains: string[]): boolean {
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function patternToRegExp(filter: NetworkFilter): RegExp {
  if (filter.isRegex) {
    return new RegExp(filter.pattern.slice(1, -1), filter.matchCase ? "" : "i");
  }
  let pattern = filter.pattern;
  let prefix = "";
  let suffix = "";
  if (pattern.startsWith("||")) {
    prefix = "^[a-z][a-z0-9+.-]*://(?:[^/?#]*\\.)?";
    pattern = pattern.slice(2);
  } else if (pattern.startsWith("|")) {
    prefix = "^";
    pattern = pattern.slice(1);
  }
  if (pattern.endsWith("|")) {
    suffix = "$";
    pattern = pattern.slice(0, -1);
  }
  const escaped = pattern.replace(/[.+?${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\^/g, "(?:[^A-Za-z0-9_.%-]|$)");
  return new RegExp(prefix + escaped + suffix, filter.matchCase ? "" : "i");
}

export function filterMatches(filter: NetworkFilter, request: MatchRequest): boolean {
  if (filter.resourceTypes.length > 0 && !filter.resourceTypes.includes(request.type)) {
    return false;
  }
  const requestHost = hostnameOf(request.url);
  const initiatorHost = request.initiator ? hostnameOf(request.initiator) : "";
  if (filter.domains.length > 0 && !domainMatches(initiatorHost, filter.domains)) {
    return false;
  }
  if (filter.excludedDomains.length > 0 && domainMatches(initiatorHost, filter.excludedDomains)) {
    return false;
  }
  if (filter.requestDomains.length > 0 && !domainMatches(requestHost, filter.requestDomains)) {
    return false;
  }
  if (filter.excludedRequestDomains.length > 0 && domainMatches(requestHost, filter.excludedRequestDomains)) {
    return false;
  }
  if (filter.thirdParty !== null && initiatorHost !== "") {
    const thirdParty = requestHost !== initiatorHost && !requestHost.endsWith(`.${initiatorHost}`) && !initiatorHost.endsWith(`.${requestHost}`);
    if (filter.thirdParty !== thirdParty) {
      return false;
    }
  }
  return patternToRegExp(filter).test(request.url);
}

export function matchNetwork(filters: NetworkFilter[], request: MatchRequest): "block" | "allow" | "none" {
  let blocked = false;
  let important = false;
  let allowed = false;
  for (const filter of filters) {
    if (!filterMatches(filter, request)) {
      continue;
    }
    if (filter.isException) {
      allowed = true;
    } else if (filter.important) {
      important = true;
      blocked = true;
    } else {
      blocked = true;
    }
  }
  if (important) {
    return "block";
  }
  if (allowed) {
    return "allow";
  }
  return blocked ? "block" : "none";
}
