// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { hostFromUrl, isPaused, normalizeHost } from "../shared/state.js";
import { readState, writeState } from "../shared/storage.js";

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`missing element ${id}`);
  }
  return element as T;
}

async function currentHost(): Promise<string | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tabs[0]?.url;
  return url ? hostFromUrl(url) : null;
}

async function render(): Promise<void> {
  const hostLabel = requireElement<HTMLParagraphElement>("host");
  const statusLabel = requireElement<HTMLParagraphElement>("status");
  const nativeLabel = requireElement<HTMLParagraphElement>("native");
  const pauseButton = requireElement<HTMLButtonElement>("pause");
  const toggleButton = requireElement<HTMLButtonElement>("toggle");

  const state = await readState();
  const host = await currentHost();
  hostLabel.textContent = host ?? "This page has no host name";
  statusLabel.textContent = isPaused(state, host)
    ? "Protection is paused for this page"
    : "Protection is active for this page";
  nativeLabel.textContent = state.nativeHostAvailable
    ? "The local network service is reachable"
    : "The local network service is not reachable, and browser protection still runs on its own";
  pauseButton.textContent = host && state.pausedHosts.includes(host) ? "Resume on this site" : "Pause on this site";
  pauseButton.disabled = host === null;
  toggleButton.textContent = state.enabled ? "Turn protection off" : "Turn protection on";
}

async function togglePause(): Promise<void> {
  const host = await currentHost();
  if (host === null) {
    return;
  }
  const state = await readState();
  const pausedHosts = state.pausedHosts.includes(host)
    ? state.pausedHosts.filter((value) => value !== host)
    : [...state.pausedHosts, normalizeHost(host)];
  await writeState({ ...state, pausedHosts });
  await render();
}

async function toggleEnabled(): Promise<void> {
  const state = await readState();
  await writeState({ ...state, enabled: !state.enabled });
  await render();
}

requireElement<HTMLButtonElement>("pause").addEventListener("click", () => {
  void togglePause();
});
requireElement<HTMLButtonElement>("toggle").addEventListener("click", () => {
  void toggleEnabled();
});

void chrome.runtime.sendMessage({ type: "adblock.refreshNative" }).finally(() => {
  void render();
});
