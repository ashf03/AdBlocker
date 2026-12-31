// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import type { CosmeticFilter, HostnameRule, NetworkFilter, ResourceType, ScriptletFilter } from "./model.js";

export type ParsedList = {
  network: NetworkFilter[];
  cosmetic: CosmeticFilter[];
  scriptlets: ScriptletFilter[];
  hostnames: HostnameRule[];
  rejected: Array<{ raw: string; reason: string }>;
};

const RESOURCE_MAP: Record<string, ResourceType> = {
  document: "main_frame",
  subdocument: "sub_frame",
  stylesheet: "stylesheet",
  script: "script",
  image: "image",
  font: "font",
  object: "object",
  xmlhttprequest: "xmlhttprequest",
  ping: "ping",
  media: "media",
  websocket: "websocket",
  other: "other"
};

function emptyParsed(): ParsedList {
  return { network: [], cosmetic: [], scriptlets: [], hostnames: [], rejected: [] };
}

function parseDomainList(value: string): { domains: string[]; excludedDomains: string[] } {
  const domains: string[] = [];
  const excludedDomains: string[] = [];
  for (const part of value.split("|")) {
    const item = part.trim().toLowerCase();
    if (item === "") {
      continue;
    }
    if (item.startsWith("~")) {
      excludedDomains.push(item.slice(1));
    } else {
      domains.push(item);
    }
  }
  return { domains, excludedDomains };
}

function parseOptions(optionText: string): Pick<NetworkFilter, "domains" | "excludedDomains" | "resourceTypes" | "thirdParty" | "important"> {
  const domains: string[] = [];
  const excludedDomains: string[] = [];
  const resourceTypes: ResourceType[] = [];
  let thirdParty: boolean | null = null;
  let important = false;

  for (const rawOption of optionText.split(",")) {
    const option = rawOption.trim();
    if (option === "") {
      continue;
    }
    if (option === "important") {
      important = true;
      continue;
    }
    if (option === "third-party" || option === "3p") {
      thirdParty = true;
      continue;
    }
    if (option === "~third-party" || option === "first-party" || option === "1p") {
      thirdParty = false;
      continue;
    }
    if (option.startsWith("domain=")) {
      const parsed = parseDomainList(option.slice("domain=".length));
      domains.push(...parsed.domains);
      excludedDomains.push(...parsed.excludedDomains);
      continue;
    }
    const negated = option.startsWith("~");
    const name = negated ? option.slice(1) : option;
    const resource = RESOURCE_MAP[name];
    if (resource && !negated) {
      resourceTypes.push(resource);
    }
  }

  return { domains, excludedDomains, resourceTypes, thirdParty, important };
}

function parseNetwork(raw: string, isException: boolean, body: string): NetworkFilter | { reason: string } {
  const optionSplit = body.split("$");
  const pattern = optionSplit[0] ?? "";
  if (pattern === "") {
    return { reason: "network filter is missing a pattern" };
  }
  const options = optionSplit.length > 1 ? parseOptions(optionSplit.slice(1).join("$")) : {
    domains: [],
    excludedDomains: [],
    resourceTypes: [],
    thirdParty: null,
    important: false
  };
  const isRegex = pattern.startsWith("/") && pattern.endsWith("/") && pattern.length > 2;
  return {
    raw,
    pattern,
    isException,
    isRegex,
    hostnameAnchor: pattern.startsWith("||"),
    leftAnchor: pattern.startsWith("|") && !pattern.startsWith("||"),
    rightAnchor: pattern.endsWith("|") && !pattern.endsWith("||"),
    ...options
  };
}

function hostnameFromNetwork(filter: NetworkFilter): HostnameRule | null {
  if (!filter.hostnameAnchor || filter.isRegex) {
    return null;
  }
  const withoutAnchor = filter.pattern.slice(2);
  const host = withoutAnchor.split(/[\^\/\*$]/)[0]?.toLowerCase() ?? "";
  if (host === "" || host.includes("*")) {
    return null;
  }
  return {
    hostname: host,
    wildcard: withoutAnchor.startsWith(".") || filter.pattern.includes("*."),
    isException: filter.isException
  };
}

function parseCosmetic(raw: string): CosmeticFilter | ScriptletFilter | { reason: string } {
  const scriptletSplit = raw.split("#%#");
  if (scriptletSplit.length === 2) {
    const domainText = scriptletSplit[0] ?? "";
    const body = (scriptletSplit[1] ?? "").trim();
    const match = body.match(/^\/\/scriptlet\((.*)\)$/);
    if (!match) {
      return { reason: "scriptlet filter is not in //scriptlet(...) form" };
    }
    const args = (match[1] ?? "")
      .split(",")
      .map((part) => part.trim().replace(/^['"]|['"]$/g, ""))
      .filter((part) => part !== "");
    const name = args.shift();
    if (!name) {
      return { reason: "scriptlet filter is missing a scriptlet name" };
    }
    const parsedDomains = parseDomainList(domainText.replaceAll(",", "|"));
    return {
      raw,
      name,
      args,
      domains: parsedDomains.domains,
      excludedDomains: parsedDomains.excludedDomains
    };
  }

  const exception = raw.includes("#@#");
  const token = exception ? "#@#" : "##";
  const index = raw.indexOf(token);
  if (index === -1) {
    return { reason: "cosmetic filter is missing a selector token" };
  }
  const domainText = raw.slice(0, index);
  const selector = raw.slice(index + token.length).trim();
  if (selector === "") {
    return { reason: "cosmetic filter is missing a selector" };
  }
  const parsedDomains = parseDomainList(domainText.replaceAll(",", "|"));
  return {
    raw,
    selector,
    domains: parsedDomains.domains,
    excludedDomains: parsedDomains.excludedDomains,
    isException: exception,
    isProcedural: selector.includes(":has(") || selector.includes(":xpath(") || selector.includes(":matches-css(")
  };
}

function parseHostsLine(raw: string): HostnameRule | null {
  const parts = raw.split(/\s+/);
  if (parts.length < 2) {
    return null;
  }
  const address = parts[0];
  if (address !== "0.0.0.0" && address !== "127.0.0.1" && address !== "::1" && address !== "::") {
    return null;
  }
  const hostname = parts[1]?.toLowerCase() ?? "";
  if (hostname === "" || hostname === "localhost") {
    return null;
  }
  return { hostname, wildcard: false, isException: false };
}

export function parseFilterList(text: string): ParsedList {
  const parsed = emptyParsed();
  for (const rawLine of text.split(/\r?\n/)) {
    const raw = rawLine.trim();
    if (raw === "" || raw.startsWith("!") || raw.startsWith("[") || raw.startsWith("# ")) {
      continue;
    }

    const hostsRule = parseHostsLine(raw);
    if (hostsRule) {
      parsed.hostnames.push(hostsRule);
      parsed.network.push({
        raw,
        pattern: `||${hostsRule.hostname}^`,
        isException: false,
        isRegex: false,
        hostnameAnchor: true,
        leftAnchor: false,
        rightAnchor: false,
        domains: [],
        excludedDomains: [],
        resourceTypes: [],
        thirdParty: null,
        important: false
      });
      continue;
    }

    if (raw.includes("##") || raw.includes("#@#") || raw.includes("#%#")) {
      const cosmetic = parseCosmetic(raw);
      if ("reason" in cosmetic) {
        parsed.rejected.push({ raw, reason: cosmetic.reason });
        continue;
      }
      if ("selector" in cosmetic) {
        parsed.cosmetic.push(cosmetic);
      } else {
        parsed.scriptlets.push(cosmetic);
      }
      continue;
    }

    const isException = raw.startsWith("@@");
    const body = isException ? raw.slice(2) : raw;
    const network = parseNetwork(raw, isException, body);
    if ("reason" in network) {
      parsed.rejected.push({ raw, reason: network.reason });
      continue;
    }
    parsed.network.push(network);
    const hostname = hostnameFromNetwork(network);
    if (hostname) {
      parsed.hostnames.push(hostname);
    }
  }
  return parsed;
}

export function mergeParsedLists(lists: ParsedList[]): ParsedList {
  const merged = emptyParsed();
  for (const list of lists) {
    merged.network.push(...list.network);
    merged.cosmetic.push(...list.cosmetic);
    merged.scriptlets.push(...list.scriptlets);
    merged.hostnames.push(...list.hostnames);
    merged.rejected.push(...list.rejected);
  }
  return merged;
}
