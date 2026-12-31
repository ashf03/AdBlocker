// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { NATIVE_COMMANDS } from "../shared/native.js";
import type { UpdateCadenceHours } from "../shared/state.js";
import { sendNativeCommand } from "./native.js";

export const LIST_UPDATE_ALARM = "adblock.listUpdate";

export function scheduleListUpdates(cadenceHours: UpdateCadenceHours): void {
  const periodInMinutes = cadenceHours * 60;
  chrome.alarms.create(LIST_UPDATE_ALARM, {
    delayInMinutes: periodInMinutes,
    periodInMinutes
  });
}

export async function refreshListsFromNativeHost(payload?: {
  enabledListIds: string[];
  updateCadenceHours: number;
}): Promise<{ ok: boolean; generatedAt?: string; reloaded: boolean }> {
  const response = await sendNativeCommand(
    NATIVE_COMMANDS.refreshLists,
    payload ?? {},
    "refreshLists"
  );
  if (!response.ok) {
    return { ok: false, reloaded: false };
  }
  const generatedAt = typeof response.payload?.generatedAt === "string" ? response.payload.generatedAt : undefined;
  return generatedAt === undefined
    ? { ok: true, reloaded: response.payload?.reloaded === true }
    : { ok: true, generatedAt, reloaded: response.payload?.reloaded === true };
}
