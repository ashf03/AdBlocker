// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { CONTROL_API_VERSION, NATIVE_HOST_NAME } from "../shared/native.js";

export const LIST_UPDATE_ALARM = "adblock.listUpdate";
const LIST_UPDATE_PERIOD_MINUTES = 12 * 60;

export function scheduleListUpdates(): void {
  chrome.alarms.create(LIST_UPDATE_ALARM, {
    delayInMinutes: LIST_UPDATE_PERIOD_MINUTES,
    periodInMinutes: LIST_UPDATE_PERIOD_MINUTES
  });
}

export async function refreshListsFromNativeHost(): Promise<boolean> {
  try {
    const response = await chrome.runtime.sendNativeMessage(NATIVE_HOST_NAME, {
      version: CONTROL_API_VERSION,
      id: "refreshLists",
      command: "refreshLists"
    });
    return Boolean(response && typeof response === "object" && "ok" in response && response.ok === true);
  } catch {
    return false;
  }
}
