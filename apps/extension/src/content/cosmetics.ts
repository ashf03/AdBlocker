// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { hostFromUrl, isPaused } from "../shared/state.js";
import { readState } from "../shared/storage.js";

const STYLE_ID = "adblock-cosmetic-style";

function applyCss(css: string): void {
  const existing = document.getElementById(STYLE_ID);
  if (existing) {
    existing.remove();
  }
  if (css.trim() === "") {
    return;
  }
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = css;
  const root = document.documentElement;
  if (root) {
    root.appendChild(style);
  }
}

async function run(): Promise<void> {
  const state = await readState();
  const host = hostFromUrl(location.href);
  if (isPaused(state, host)) {
    applyCss("");
    return;
  }
  const stored = await chrome.storage.local.get("adblock.cosmeticCss");
  const css = typeof stored["adblock.cosmeticCss"] === "string" ? stored["adblock.cosmeticCss"] : "";
  applyCss(css);
}

void run();
