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
    function query(queryInfo: { active?: boolean; currentWindow?: boolean }): Promise<Array<{ url?: string }>>;
  }

  namespace declarativeNetRequest {
    type Rule = {
      id: number;
      priority?: number;
      action: { type: string };
      condition: Record<string, unknown>;
    };
    function updateSessionRules(options: { removeRuleIds?: number[]; addRules?: Rule[] }): Promise<void>;
    function updateDynamicRules(options: { removeRuleIds?: number[]; addRules?: Rule[] }): Promise<void>;
    function getDynamicRules(): Promise<Rule[]>;
    function getSessionRules(): Promise<Rule[]>;
  }
}
