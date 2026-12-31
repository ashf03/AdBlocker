// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export type ResourceType =
  | "main_frame"
  | "sub_frame"
  | "stylesheet"
  | "script"
  | "image"
  | "font"
  | "object"
  | "xmlhttprequest"
  | "ping"
  | "media"
  | "websocket"
  | "other";

export type NetworkFilter = {
  raw: string;
  pattern: string;
  isException: boolean;
  isRegex: boolean;
  hostnameAnchor: boolean;
  leftAnchor: boolean;
  rightAnchor: boolean;
  domains: string[];
  excludedDomains: string[];
  requestDomains: string[];
  excludedRequestDomains: string[];
  resourceTypes: ResourceType[];
  thirdParty: boolean | null;
  important: boolean;
  matchCase: boolean;
  redirect: string | null;
  document: boolean;
  cname: boolean;
  badfilter: boolean;
};

export type CosmeticFilter = {
  raw: string;
  selector: string;
  domains: string[];
  excludedDomains: string[];
  isException: boolean;
  isProcedural: boolean;
  style: string | null;
};

export type ScriptletFilter = {
  raw: string;
  name: string;
  args: string[];
  domains: string[];
  excludedDomains: string[];
  isException: boolean;
};

export type HostnameRule = {
  hostname: string;
  wildcard: boolean;
  isException: boolean;
  cname: boolean;
};

export type ListMetadata = {
  id?: string;
  title: string | null;
  version: string | null;
  expires: string | null;
  homepage: string | null;
  license: string | null;
  licenseUrl?: string | null;
  attribution?: string | null;
  sourceUrl?: string | null;
  category?: string | null;
};

export type CompiledArtifacts = {
  version: number;
  generatedAt: string;
  lists: ListMetadata[];
  staticRulesets: Array<{
    id: string;
    enabled: boolean;
    path: string;
  }>;
  cosmeticCss: string;
  scriptlets: ScriptletFilter[];
  hostnames: HostnameRule[];
  report: CompileReport;
};

export type QuotaPressure = {
  staticUsed: number;
  staticLimit: number;
  dynamicUsed: number;
  dynamicLimit: number;
  staticRegexUsed: number;
  staticRegexLimit: number;
  dynamicRegexUsed: number;
  dynamicRegexLimit: number;
  sessionReserved: number;
  redirectedToDns: number;
};

export type CompileReport = {
  acceptedNetwork: number;
  acceptedCosmetic: number;
  acceptedScriptlets: number;
  acceptedHostnames: number;
  rejected: Array<{ raw: string; reason: string }>;
  staticRuleCount: number;
  dynamicRuleCount: number;
  regexRuleCount: number;
  quota: QuotaPressure;
  lists: ListMetadata[];
};

export type CosmeticDocument = {
  generic: string[];
  specific: Array<{ selector: string; domains: string[]; excludedDomains: string[]; style: string | null }>;
  exceptions: Array<{ selector: string; domains: string[]; excludedDomains: string[] }>;
  procedural: Array<{ selector: string; domains: string[]; excludedDomains: string[]; isException: boolean }>;
};
