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
  resourceTypes: ResourceType[];
  thirdParty: boolean | null;
  important: boolean;
};

export type CosmeticFilter = {
  raw: string;
  selector: string;
  domains: string[];
  excludedDomains: string[];
  isException: boolean;
  isProcedural: boolean;
};

export type ScriptletFilter = {
  raw: string;
  name: string;
  args: string[];
  domains: string[];
  excludedDomains: string[];
};

export type HostnameRule = {
  hostname: string;
  wildcard: boolean;
  isException: boolean;
};

export type CompiledArtifacts = {
  version: number;
  generatedAt: string;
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
};
