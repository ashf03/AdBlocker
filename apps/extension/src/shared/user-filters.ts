// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { dnrRegexUnsupportedReason } from "./regex.js";

export const USER_RULE_ID_BASE = 2100000000;

type UserRule = chrome.declarativeNetRequest.Rule;

const RESOURCE_MAP: Record<string, string> = {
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
  xmlhttprequest: "xmlhttprequest",
  xhr: "xmlhttprequest",
  ping: "ping",
  beacon: "ping",
  media: "media",
  websocket: "websocket",
  other: "other",
  popup: "popup"
};

const REDIRECTS: Record<string, string> = {
  "noop.js": "/resources/noop.js",
  "1x1.gif": "/resources/1x1.gif",
  "noop.css": "/resources/noop.css",
  "noop.html": "/resources/noop.html",
  "noop.txt": "/resources/noop.txt",
  "noop.json": "/resources/noop.json"
};

function parseDomains(value: string): { domains: string[]; excludedDomains: string[] } {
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

function isCosmetic(line: string): boolean {
  return (
    line.includes("##") ||
    line.includes("#@#") ||
    line.includes("#?#") ||
    line.includes("#$#") ||
    line.includes("#%#")
  );
}

export function compileUserNetworkFilters(filters: string[], limit: number): UserRule[] {
  const rules: UserRule[] = [];
  for (const raw of filters) {
    if (rules.length >= limit) {
      break;
    }
    const line = raw.trim();
    if (line === "" || line.startsWith("!") || isCosmetic(line)) {
      continue;
    }
    const isException = line.startsWith("@@");
    const body = isException ? line.slice(2) : line;
    let pattern = body;
    let optionText = "";
    if (body.startsWith("/") && body.lastIndexOf("/") > 0) {
      const end = body.lastIndexOf("/");
      const maybeOptions = body.slice(end + 1);
      pattern = body.slice(0, end + 1).trim();
      optionText = maybeOptions.startsWith("$") ? maybeOptions.slice(1) : "";
    } else {
      const optionIndex = body.indexOf("$");
      pattern = (optionIndex === -1 ? body : body.slice(0, optionIndex)).trim();
      optionText = optionIndex === -1 ? "" : body.slice(optionIndex + 1);
    }
    if (pattern === "") {
      continue;
    }

    const domains: string[] = [];
    const excludedDomains: string[] = [];
    const requestDomains: string[] = [];
    const excludedRequestDomains: string[] = [];
    const resourceTypes: string[] = [];
    let thirdParty: boolean | null = null;
    let important = false;
    let matchCase = false;
    let document = false;
    let redirect: string | null = null;
    let unsupported = false;

    if (optionText !== "") {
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
        if (key === "third-party" || key === "3p") {
          thirdParty = true;
          continue;
        }
        if (key === "~third-party" || key === "first-party" || key === "1p") {
          thirdParty = false;
          continue;
        }
        if (key === "domain" || key === "from") {
          const parsed = parseDomains(value);
          for (const domain of parsed.domains) {
            domains.push(domain);
          }
          for (const domain of parsed.excludedDomains) {
            excludedDomains.push(domain);
          }
          continue;
        }
        if (key === "to") {
          const parsed = parseDomains(value);
          for (const domain of parsed.domains) {
            requestDomains.push(domain);
          }
          continue;
        }
        if (key === "denyallow") {
          const parsed = parseDomains(value);
          for (const domain of parsed.domains) {
            excludedRequestDomains.push(domain);
          }
          for (const domain of parsed.excludedDomains) {
            excludedRequestDomains.push(domain);
          }
          continue;
        }
        if (key === "document" || key === "doc") {
          document = true;
          resourceTypes.push("main_frame");
          continue;
        }
        if (key === "redirect" || key === "redirect-rule") {
          redirect = value.split(":")[0]?.trim() ?? "";
          continue;
        }
        const resource = RESOURCE_MAP[key];
        if (resource) {
          resourceTypes.push(resource);
          continue;
        }
        unsupported = true;
        break;
      }
    }

    if (unsupported) {
      continue;
    }

    const isRegex = pattern.startsWith("/") && pattern.endsWith("/") && pattern.length > 2;
    if (isRegex) {
      const body = pattern.slice(1, -1);
      try {
        new RegExp(body);
      } catch {
        continue;
      }
      if (dnrRegexUnsupportedReason(body, matchCase) !== null) {
        continue;
      }
    }
    let action: UserRule["action"];
    if (isException && document) {
      action = { type: "allowAllRequests" };
    } else if (redirect) {
      const path = REDIRECTS[redirect];
      if (!path) {
        continue;
      }
      action = { type: "redirect", redirect: { extensionPath: path } };
    } else {
      action = { type: isException ? "allow" : "block" };
    }

    rules.push({
      id: USER_RULE_ID_BASE + rules.length + 1,
      priority: important ? 1000 : isException ? 100 : 1,
      action,
      condition: {
        ...(isRegex ? { regexFilter: pattern.slice(1, -1) } : { urlFilter: pattern }),
        ...(matchCase ? { isUrlFilterCaseSensitive: true } : {}),
        ...(domains.length > 0 ? { initiatorDomains: domains } : {}),
        ...(excludedDomains.length > 0 ? { excludedInitiatorDomains: excludedDomains } : {}),
        ...(requestDomains.length > 0 ? { requestDomains } : {}),
        ...(excludedRequestDomains.length > 0 ? { excludedRequestDomains } : {}),
        ...(resourceTypes.length > 0 || document ? { resourceTypes: document ? ["main_frame", "sub_frame"] : resourceTypes } : {}),
        ...(thirdParty === true ? { domainType: "thirdParty" } : {}),
        ...(thirdParty === false ? { domainType: "firstParty" } : {})
      }
    });
  }
  return rules;
}
