// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { hostCovered, hostFromUrl, isPaused, normalizeHost } from "../shared/state.js";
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
  const reportLabel = requireElement<HTMLParagraphElement>("report");
  const pauseButton = requireElement<HTMLButtonElement>("pause");
  const toggleButton = requireElement<HTMLButtonElement>("toggle");

  const state = await readState();
  const host = await currentHost();
  const stored = await chrome.storage.local.get("adblock.compileReport");
  const report = stored["adblock.compileReport"];
  hostLabel.textContent = host ?? "This page has no host name";
  statusLabel.textContent = isPaused(state, host)
    ? "Protection is paused for this page"
    : "Protection is active for this page";
  nativeLabel.textContent = state.nativeHostAvailable
    ? "The local network service is reachable"
    : "The local network service is not reachable, and browser protection still runs on its own";
  if (report && typeof report === "object" && report !== null && "acceptedNetwork" in report) {
    const acceptedNetwork = Number((report as { acceptedNetwork: number }).acceptedNetwork);
    const acceptedHostnames = Number((report as { acceptedHostnames?: number }).acceptedHostnames ?? 0);
    reportLabel.textContent = `${acceptedNetwork} network rules and ${acceptedHostnames} DNS hostnames are active`;
  } else {
    reportLabel.textContent = "No compiled list report is available yet";
  }
  pauseButton.textContent = host && hostCovered(host, state.pausedHosts) ? "Resume on this site" : "Pause on this site";
  pauseButton.disabled = host === null;
  toggleButton.textContent = state.enabled ? "Turn protection off" : "Turn protection on";
}

async function togglePause(): Promise<void> {
  const host = await currentHost();
  if (host === null) {
    return;
  }
  const state = await readState();
  const pausedHosts = hostCovered(host, state.pausedHosts)
    ? state.pausedHosts.filter((value) => !(host === value || host.endsWith(`.${value}`)))
    : [...state.pausedHosts, normalizeHost(host)];
  await writeState({ ...state, pausedHosts });
  await chrome.runtime.sendMessage({ type: "adblock.applyPolicy" });
  await render();
}

async function toggleEnabled(): Promise<void> {
  const state = await readState();
  await writeState({ ...state, enabled: !state.enabled });
  await chrome.runtime.sendMessage({ type: "adblock.applyPolicy" });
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
