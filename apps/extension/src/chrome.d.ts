// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

declare namespace chrome {
  namespace runtime {
    const onInstalled: { addListener(callback: () => void): void };
    const onStartup: { addListener(callback: () => void): void };
    const onMessage: {
      addListener(
        callback: (
          message: unknown,
          sender: unknown,
          sendResponse: (response?: unknown) => void
        ) => boolean | void
      ): void;
    };
    function sendMessage(message: unknown): Promise<unknown>;
    function sendNativeMessage(application: string, message: unknown): Promise<unknown>;
    function getURL(path: string): string;
  }

  namespace storage {
    namespace local {
      function get(keys?: string | string[] | Record<string, unknown> | null): Promise<Record<string, unknown>>;
      function set(items: Record<string, unknown>): Promise<void>;
    }
    const onChanged: {
      addListener(callback: (changes: Record<string, unknown>, areaName: string) => void): void;
    };
  }

  namespace tabs {
    function query(queryInfo: {
      active?: boolean;
      currentWindow?: boolean;
    }): Promise<Array<{ id?: number; url?: string }>>;
  }

  namespace action {
    function getBadgeText(details: { tabId?: number }): Promise<string>;
    function setBadgeBackgroundColor(details: { color: string; tabId?: number }): Promise<void>;
  }

  namespace alarms {
    function create(name: string, alarmInfo: { periodInMinutes?: number; delayInMinutes?: number }): void;
    const onAlarm: {
      addListener(callback: (alarm: { name: string }) => void): void;
    };
  }

  namespace scripting {
    type RegisteredContentScript = {
      id: string;
      matches?: string[];
      excludeMatches?: string[];
      js?: string[];
      runAt?: "document_start" | "document_end" | "document_idle";
      allFrames?: boolean;
      persistAcrossSessions?: boolean;
      world?: "ISOLATED" | "MAIN";
    };
    function registerContentScripts(scripts: RegisteredContentScript[]): Promise<void>;
    function unregisterContentScripts(filter?: { ids?: string[] }): Promise<void>;
    function getRegisteredContentScripts(filter?: { ids?: string[] }): Promise<RegisteredContentScript[]>;
  }

  namespace declarativeNetRequest {
    type Rule = {
      id: number;
      priority?: number;
      action: { type: string; redirect?: { extensionPath: string } };
      condition: Record<string, unknown>;
    };
    function updateSessionRules(options: { removeRuleIds?: number[]; addRules?: Rule[] }): Promise<void>;
    function updateDynamicRules(options: { removeRuleIds?: number[]; addRules?: Rule[] }): Promise<void>;
    function updateEnabledRulesets(options: {
      enableRulesetIds?: string[];
      disableRulesetIds?: string[];
    }): Promise<void>;
    function getDynamicRules(): Promise<Rule[]>;
    function getSessionRules(): Promise<Rule[]>;
    function getEnabledRulesets(): Promise<string[]>;
    function getAvailableStaticRuleCount(): Promise<number>;
    function setExtensionActionOptions(options: { displayActionCountAsBadgeText?: boolean }): Promise<void>;
    function getMatchedRules(filter?: { tabId?: number; minTimeStamp?: number }): Promise<{
      rulesMatchedInfo: Array<{
        rule: { ruleId: number; rulesetId: string };
        tabId: number;
        timeStamp: number;
      }>;
    }>;
  }
}
