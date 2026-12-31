// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import {
  NATIVE_COMMANDS,
  NATIVE_HOST_NAME,
  nativeRequest,
  parseNativeHealth,
  parseNativeResponse,
  type NativeCommand,
  type NativeHealth,
  type NativeResponse
} from "../shared/native.js";

export async function sendNativeCommand(
  command: NativeCommand,
  payload?: Record<string, unknown>,
  id?: string
): Promise<NativeResponse> {
  try {
    const raw = await chrome.runtime.sendNativeMessage(NATIVE_HOST_NAME, nativeRequest(command, payload, id ?? command));
    return parseNativeResponse(raw);
  } catch (error) {
    return {
      version: 1,
      id: id ?? command,
      ok: false,
      error: error instanceof Error ? error.message : "native host is not reachable"
    };
  }
}

export async function readNativeHealth(): Promise<NativeHealth> {
  return parseNativeHealth(await sendNativeCommand(NATIVE_COMMANDS.health, undefined, "health"));
}
