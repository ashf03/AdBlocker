// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { cosmeticFilterFor } from "../shared/picker.js";
import { hostFromUrl } from "../shared/state.js";
import { readState, writeState } from "../shared/storage.js";

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`missing element ${id}`);
  }
  return element as T;
}

requireElement<HTMLFormElement>("picker-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const selector = requireElement<HTMLInputElement>("selector").value.trim();
  const status = requireElement<HTMLParagraphElement>("picker-status");
  void chrome.tabs.query({ active: true, currentWindow: true }).then(async (tabs) => {
    const host = tabs[0]?.url ? hostFromUrl(tabs[0].url) : null;
    const filter = host === null ? null : cosmeticFilterFor(host, selector);
    if (filter === null) {
      status.textContent = "A host and a safe selector are required before a cosmetic filter can be stored";
      return;
    }
    const state = await readState();
    if (!state.customFilters.includes(filter)) {
      await writeState({ ...state, customFilters: [...state.customFilters, filter] });
    }
    await chrome.runtime.sendMessage({ type: "adblock.applyPolicy" });
    status.textContent = "The cosmetic filter is stored on this machine";
  });
});
