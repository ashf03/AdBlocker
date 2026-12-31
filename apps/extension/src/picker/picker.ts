// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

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
  if (selector === "") {
    status.textContent = "A selector is required before a cosmetic filter can be stored";
    return;
  }
  void readState().then(async (state) => {
    const filter = `##${selector}`;
    if (!state.customFilters.includes(filter)) {
      await writeState({ ...state, customFilters: [...state.customFilters, filter] });
    }
    status.textContent = "The cosmetic filter is stored on this machine";
  });
});
