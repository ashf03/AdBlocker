// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import type {
  CosmeticFilter,
  HostnameRule,
  ListMetadata,
  NetworkFilter,
  ResourceType,
  ScriptletFilter
} from "./model.js";
import { dnrRegexUnsupportedReason } from "./regex.js";
import { canonicalScriptletName, isKnownScriptlet } from "./scriptlets.js";

export type ParsedList = {
  metadata: ListMetadata;
  network: NetworkFilter[];
  cosmetic: CosmeticFilter[];
  scriptlets: ScriptletFilter[];
  hostnames: HostnameRule[];
  rejected: Array<{ raw: string; reason: string }>;
};

const ALL_RESOURCE_TYPES: ResourceType[] = [
  "main_frame",
  "sub_frame",
  "stylesheet",
  "script",
  "image",
  "font",
  "object",
  "xmlhttprequest",
  "ping",
  "media",
  "websocket",
  "other"
];

const RESOURCE_MAP: Record<string, ResourceType> = {
  document: "main_frame",
  doc: "main_frame",
  subdocument: "sub_frame",
  frame: "sub_frame",
  stylesheet: "stylesheet",
  css: "stylesheet",
  script: "script",
  image: "image",
  img: "image",
  font: "font",
  object: "object",
  object_subrequest: "object",
  xmlhttprequest: "xmlhttprequest",
  xhr: "xmlhttprequest",
  ping: "ping",
  beacon: "ping",
  media: "media",
  websocket: "websocket",
  other: "other"
};

const UNSUPPORTED_OPTIONS = new Set([
  "csp",
  "replace",
  "removeparam",
  "queryprune",
  "header",
  "permissions",
  "method",
  "uritransform",
  "inline-script",
  "inline-font",
  "empty",
  "mp4",
  "webrtc",
  "genericblock",
  "generichide",
  "elemhide",
  "shide",
  "specifichide",
  "ehide"
]);

function emptyParsed(): ParsedList {
  return {
    metadata: { title: null, version: null, expires: null, homepage: null, license: null },
    network: [],
    cosmetic: [],
    scriptlets: [],
    hostnames: [],
    rejected: []
  };
}

export function parseDomainList(value: string): { domains: string[]; excludedDomains: string[] } {
  const domains: string[] = [];
  const excludedDomains: string[] = [];
  for (const part of value.split(/[|,]/)) {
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

function parseMetadataLine(raw: string, metadata: ListMetadata): void {
  const match = raw.match(/^!\s*(Title|Version|Expires|Homepage|Licence|License)\s*:\s*(.+)$/i);
  if (!match) {
    return;
  }
  const key = (match[1] ?? "").toLowerCase();
  const value = (match[2] ?? "").trim();
  if (key === "title") metadata.title = value;
  if (key === "version") metadata.version = value;
  if (key === "expires") metadata.expires = value;
  if (key === "homepage") metadata.homepage = value;
  if (key === "licence" || key === "license") metadata.license = value;
}

function splitPatternAndOptions(body: string): { pattern: string; options: string | null } {
  if (body.startsWith("/") && body.lastIndexOf("/") > 0) {
    const end = body.lastIndexOf("/");
    const maybeOptions = body.slice(end + 1);
    if (maybeOptions.startsWith("$")) {
      return { pattern: body.slice(0, end + 1), options: maybeOptions.slice(1) };
    }
    return { pattern: body, options: null };
  }
  const index = body.indexOf("$");
  if (index === -1) {
    return { pattern: body, options: null };
  }
  return { pattern: body.slice(0, index), options: body.slice(index + 1) };
}

function parseOptions(optionText: string): Omit<NetworkFilter, "raw" | "pattern" | "isException" | "isRegex" | "hostnameAnchor" | "leftAnchor" | "rightAnchor"> | { reason: string } {
  const included: ResourceType[] = [];
  const excluded: ResourceType[] = [];
  const domains: string[] = [];
  const excludedDomains: string[] = [];
  const requestDomains: string[] = [];
  const excludedRequestDomains: string[] = [];
  let thirdParty: boolean | null = null;
  let important = false;
  let matchCase = false;
  let redirect: string | null = null;
  let document = false;
  let cname = false;
  let badfilter = false;

  for (const rawOption of optionText.split(",")) {
    const option = rawOption.trim();
    if (option === "") {
      continue;
    }
    const eq = option.indexOf("=");
    const key = (eq === -1 ? option : option.slice(0, eq)).toLowerCase();
    const value = eq === -1 ? "" : option.slice(eq + 1);

    if (key === "important") {
      important = true;
      continue;
    }
    if (key === "match-case") {
      matchCase = true;
      continue;
    }
    if (key === "badfilter") {
      badfilter = true;
      continue;
    }
    if (key === "cname") {
      cname = true;
      continue;
    }
    if (key === "third-party" || key === "3p") {
      thirdParty = true;
      continue;
    }
    if (key === "~third-party" || key === "first-party" || key === "1p" || key === "~3p") {
      thirdParty = false;
      continue;
    }
    if (key === "domain" || key === "from") {
      const parsed = parseDomainList(value);
      domains.push(...parsed.domains);
      excludedDomains.push(...parsed.excludedDomains);
      continue;
    }
    if (key === "denyallow") {
      const parsed = parseDomainList(value);
      excludedRequestDomains.push(...parsed.domains, ...parsed.excludedDomains);
      continue;
    }
    if (key === "to") {
      const parsed = parseDomainList(value);
      requestDomains.push(...parsed.domains);
      excludedRequestDomains.push(...parsed.excludedDomains);
      continue;
    }
    if (key === "redirect" || key === "redirect-rule") {
      redirect = value.trim();
      continue;
    }
    if (key === "document" || key === "doc") {
      document = true;
      included.push("main_frame");
      continue;
    }
    if (key === "popup") {
      return { reason: "popup filters are not representable in declarativeNetRequest" };
    }
    if (key === "all") {
      included.push(...ALL_RESOURCE_TYPES);
      continue;
    }
    if (UNSUPPORTED_OPTIONS.has(key.replace(/^~/, ""))) {
      return { reason: `option ${key} is not supported by this compiler` };
    }
    const negated = key.startsWith("~");
    const resource = RESOURCE_MAP[negated ? key.slice(1) : key];
    if (resource) {
      if (negated) {
        excluded.push(resource);
      } else {
        included.push(resource);
      }
      continue;
    }
    return { reason: `unknown option ${key}` };
  }

  let resourceTypes = included;
  if (resourceTypes.length === 0 && excluded.length > 0) {
    resourceTypes = ALL_RESOURCE_TYPES.filter((type) => !excluded.includes(type));
  } else if (excluded.length > 0) {
    resourceTypes = resourceTypes.filter((type) => !excluded.includes(type));
  }

  return {
    domains,
    excludedDomains,
    requestDomains,
    excludedRequestDomains,
    resourceTypes: [...new Set(resourceTypes)],
    thirdParty,
    important,
    matchCase,
    redirect,
    document,
    cname,
    badfilter
  };
}

function parseNetwork(raw: string, isException: boolean, body: string): NetworkFilter | { reason: string } {
  const split = splitPatternAndOptions(body);
  if (split.pattern === "") {
    return { reason: "network filter is missing a pattern" };
  }
  const options = split.options === null
    ? {
        domains: [],
        excludedDomains: [],
        requestDomains: [],
        excludedRequestDomains: [],
        resourceTypes: [],
        thirdParty: null,
        important: false,
        matchCase: false,
        redirect: null,
        document: false,
        cname: false,
        badfilter: false
      }
    : parseOptions(split.options);
  if ("reason" in options) {
    return options;
  }
  const isRegex = split.pattern.startsWith("/") && split.pattern.endsWith("/") && split.pattern.length > 2;
  if (isRegex) {
    const body = split.pattern.slice(1, -1);
    try {
      new RegExp(body);
    } catch {
      return { reason: "network filter contains an invalid regular expression" };
    }
    const unsupported = dnrRegexUnsupportedReason(body, options.matchCase);
    if (unsupported) {
      return { reason: unsupported };
    }
  }
  return {
    raw,
    pattern: split.pattern,
    isException,
    isRegex,
    hostnameAnchor: split.pattern.startsWith("||"),
    leftAnchor: split.pattern.startsWith("|") && !split.pattern.startsWith("||"),
    rightAnchor: split.pattern.endsWith("|"),
    ...options
  };
}

export function hostnameFromNetwork(filter: NetworkFilter): HostnameRule | null {
  if (!filter.hostnameAnchor || filter.isRegex) {
    return null;
  }
  let rest = filter.pattern.slice(2);
  if (rest.startsWith("*.")) {
    rest = rest.slice(2);
  }
  const host = rest.split(/[\^\/\*$|]/)[0]?.toLowerCase() ?? "";
  if (host === "" || host.includes("*") || !host.includes(".")) {
    return null;
  }
  const remainder = rest.slice(host.length);
  const hostnameOnly = remainder === "" || remainder === "^" || remainder === "|" || remainder === "^|";
  if (!hostnameOnly) {
    return null;
  }
  return {
    hostname: host,
    wildcard: true,
    isException: filter.isException,
    cname: filter.cname
  };
}

function isProceduralSelector(selector: string): boolean {
  return (
    selector.includes(":has(") ||
    selector.includes(":-abp-has(") ||
    selector.includes(":xpath(") ||
    selector.includes(":matches-css(") ||
    selector.includes(":matches-attr(") ||
    selector.includes(":min-text-length(") ||
    selector.includes(":upward(") ||
    selector.includes(":watch-attr(") ||
    selector.includes(":remove(") ||
    selector.startsWith("+js(")
  );
}

function parseCosmetic(raw: string): CosmeticFilter | ScriptletFilter | { reason: string } {
  const tokens: Array<{ token: string; kind: "scriptlet" | "style" | "procedural" | "element"; exception: boolean }> = [
    { token: "#@%#", kind: "scriptlet", exception: true },
    { token: "#%#", kind: "scriptlet", exception: false },
    { token: "#@$#", kind: "style", exception: true },
    { token: "#$#", kind: "style", exception: false },
    { token: "#@?#", kind: "procedural", exception: true },
    { token: "#?#", kind: "procedural", exception: false },
    { token: "#@#", kind: "element", exception: true },
    { token: "##", kind: "element", exception: false }
  ];

  for (const entry of tokens) {
    const index = raw.indexOf(entry.token);
    if (index === -1) {
      continue;
    }
    const domainText = raw.slice(0, index);
    const body = raw.slice(index + entry.token.length).trim();
    const parsedDomains = parseDomainList(domainText);
    const scriptletBody = body.startsWith("+js(") || body.startsWith("scriptlet(") || body.startsWith("//scriptlet(");
    if (entry.kind === "scriptlet" || ((entry.kind === "element" || entry.kind === "procedural") && scriptletBody)) {
      const match = body.match(/^(?:\/\/)?scriptlet\((.*)\)$/) ?? body.match(/^\+js\((.*)\)$/);
      if (!match) {
        return { reason: "scriptlet filter is not in scriptlet(...) form" };
      }
      const args = splitScriptletArgs(match[1] ?? "");
      const name = canonicalScriptletName(args.shift() ?? "");
      if (name === "") {
        return { reason: "scriptlet filter is missing a scriptlet name" };
      }
      if (!isKnownScriptlet(name)) {
        return { reason: `scriptlet ${name} is not in the reviewed library` };
      }
      return {
        raw,
        name,
        args,
        domains: parsedDomains.domains,
        excludedDomains: parsedDomains.excludedDomains,
        isException: entry.exception
      };
    }
    if (body === "") {
      return { reason: "cosmetic filter is missing a selector" };
    }
    let selector = body;
    let style: string | null = null;
    if (entry.kind === "style") {
      const brace = body.indexOf("{");
      if (brace === -1) {
        selector = body;
        style = "display: none !important;";
      } else {
        selector = body.slice(0, brace).trim();
        style = body.slice(brace + 1).replace(/}\s*$/, "").trim();
      }
    }
    return {
      raw,
      selector,
      domains: parsedDomains.domains,
      excludedDomains: parsedDomains.excludedDomains,
      isException: entry.exception,
      isProcedural: entry.kind === "procedural" || isProceduralSelector(selector),
      style
    };
  }
  return { reason: "cosmetic filter is missing a selector token" };
}

function splitScriptletArgs(value: string): string[] {
  const args: string[] = [];
  let current = "";
  let quote: string | null = null;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i] ?? "";
    if (quote) {
      if (char === quote) {
        quote = null;
      } else {
        current += char;
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      continue;
    }
    if (char === ",") {
      args.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim() !== "") {
    args.push(current.trim());
  }
  return args;
}

function parseBareHostLine(raw: string): { hostname: string; ipv4: boolean } | null {
  const value = raw.toLowerCase();
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) {
    return { hostname: value, ipv4: true };
  }
  if (/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(value) && value.includes(".")) {
    return { hostname: value, ipv4: false };
  }
  return null;
}

function parseHostsLine(raw: string): HostnameRule | null {
  const hash = raw.indexOf("#");
  const line = (hash === -1 ? raw : raw.slice(0, hash)).trim();
  const parts = line.split(/\s+/);
  if (parts.length < 2) {
    return null;
  }
  const address = parts[0];
  if (address !== "0.0.0.0" && address !== "127.0.0.1" && address !== "::1" && address !== "::") {
    return null;
  }
  const hostname = parts[1]?.toLowerCase() ?? "";
  if (hostname === "" || hostname === "localhost" || hostname === "localhost.localdomain") {
    return null;
  }
  return { hostname, wildcard: false, isException: false, cname: false };
}

function looksCosmetic(raw: string): boolean {
  return (
    raw.includes("##") ||
    raw.includes("#@#") ||
    raw.includes("#?#") ||
    raw.includes("#@?#") ||
    raw.includes("#$#") ||
    raw.includes("#@$#") ||
    raw.includes("#%#") ||
    raw.includes("#@%#")
  );
}

function stripBadfilter(raw: string): string {
  return raw
    .replace(/^@@/, "")
    .replace(/\$badfilter,/i, "$")
    .replace(/,badfilter/gi, "")
    .replace(/\$badfilter$/i, "")
    .replace(/\$$/, "");
}

function applyBadfilters(parsed: ParsedList): void {
  const bad = new Set(parsed.network.filter((filter) => filter.badfilter).map((filter) => stripBadfilter(filter.raw)));
  parsed.network = parsed.network.filter((filter) => {
    if (filter.badfilter) {
      return false;
    }
    return !bad.has(stripBadfilter(filter.raw));
  });
}

export function parseFilterList(text: string): ParsedList {
  const parsed = emptyParsed();
  for (const rawLine of text.split(/\r?\n/)) {
    const raw = rawLine.trim();
    if (raw === "") {
      continue;
    }
    if (raw.startsWith("!")) {
      parseMetadataLine(raw, parsed.metadata);
      continue;
    }
    if (raw.startsWith("[") || raw.startsWith("# ")) {
      continue;
    }

    const bareHost = parseBareHostLine(raw);
    if (bareHost) {
      if (!bareHost.ipv4) {
        parsed.hostnames.push({ hostname: bareHost.hostname, wildcard: true, isException: false, cname: false });
      }
      parsed.network.push({
        raw,
        pattern: bareHost.ipv4 ? `://${bareHost.hostname}` : `||${bareHost.hostname}^`,
        isException: false,
        isRegex: false,
        hostnameAnchor: !bareHost.ipv4,
        leftAnchor: false,
        rightAnchor: false,
        domains: [],
        excludedDomains: [],
        requestDomains: [],
        excludedRequestDomains: [],
        resourceTypes: [],
        thirdParty: null,
        important: false,
        matchCase: false,
        redirect: null,
        document: false,
        cname: false,
        badfilter: false
      });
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
        requestDomains: [],
        excludedRequestDomains: [],
        resourceTypes: [],
        thirdParty: null,
        important: false,
        matchCase: false,
        redirect: null,
        document: false,
        cname: false,
        badfilter: false
      });
      continue;
    }

    if (looksCosmetic(raw)) {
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
  applyBadfilters(parsed);
  return parsed;
}

export function mergeParsedLists(lists: ParsedList[]): ParsedList {
  const merged = emptyParsed();
  const seenNetwork = new Set<string>();
  const seenCosmetic = new Set<string>();
  const seenScriptlets = new Set<string>();
  for (const list of lists) {
    for (const filter of list.network) {
      if (seenNetwork.has(filter.raw)) {
        continue;
      }
      seenNetwork.add(filter.raw);
      merged.network.push(filter);
    }
    for (const filter of list.cosmetic) {
      if (seenCosmetic.has(filter.raw)) {
        continue;
      }
      seenCosmetic.add(filter.raw);
      merged.cosmetic.push(filter);
    }
    for (const filter of list.scriptlets) {
      if (seenScriptlets.has(filter.raw)) {
        continue;
      }
      seenScriptlets.add(filter.raw);
      merged.scriptlets.push(filter);
    }
    for (const rule of list.hostnames) {
      merged.hostnames.push(rule);
    }
    for (const entry of list.rejected) {
      merged.rejected.push(entry);
    }
  }
  applyBadfilters(merged);
  return merged;
}
