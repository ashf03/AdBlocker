// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

(() => {
const OVERLAY_ID = "adblock-picker-overlay";
const HIGHLIGHT_ID = "adblock-picker-highlight";

function cssEscape(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

function unique(selector: string): boolean {
  try {
    return document.querySelectorAll(selector).length === 1;
  } catch {
    return false;
  }
}

function selectorFor(element: Element): string {
  if (element.id !== "") {
    const byId = `#${cssEscape(element.id)}`;
    if (unique(byId)) {
      return byId;
    }
  }
  const parts: string[] = [];
  let current: Element | null = element;
  while (current && current !== document.documentElement && parts.length < 5) {
    const tag = current.tagName.toLowerCase();
    const classes = Array.from(current.classList)
      .filter((name) => name !== "" && !name.startsWith("adblock-"))
      .slice(0, 2)
      .map((name) => `.${cssEscape(name)}`)
      .join("");
    let part = `${tag}${classes}`;
    const parent: Element | null = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter((child: Element) => child.tagName === current?.tagName);
      if (siblings.length > 1) {
        part += `:nth-of-type(${siblings.indexOf(current) + 1})`;
      }
    }
    parts.unshift(part);
    const candidate = parts.join(" > ");
    if (unique(candidate)) {
      return candidate;
    }
    current = parent;
  }
  return parts.join(" > ");
}

function removePicker(): void {
  document.getElementById(OVERLAY_ID)?.remove();
  document.getElementById(HIGHLIGHT_ID)?.remove();
}

function startPicker(): void {
  removePicker();
  const overlay = document.createElement("div");
  overlay.id = OVERLAY_ID;
  overlay.textContent = "Click an element to hide it. Press Escape to cancel.";
  overlay.setAttribute(
    "style",
    "position:fixed;z-index:2147483647;left:12px;right:12px;top:12px;padding:10px 14px;background:#f6edd8;color:#2b2418;border:2px solid #2b2418;font:18px 'Patrick Hand',sans-serif;"
  );
  const highlight = document.createElement("div");
  highlight.id = HIGHLIGHT_ID;
  highlight.setAttribute(
    "style",
    "position:fixed;z-index:2147483646;pointer-events:none;border:2px dashed #e07a3d;background:rgba(243,211,106,0.25);"
  );
  document.documentElement.append(overlay, highlight);

  const move = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element) || target === overlay || overlay.contains(target)) {
      return;
    }
    const box = target.getBoundingClientRect();
    highlight.style.top = `${box.top}px`;
    highlight.style.left = `${box.left}px`;
    highlight.style.width = `${box.width}px`;
    highlight.style.height = `${box.height}px`;
  };

  const stop = (): void => {
    document.removeEventListener("mousemove", move, true);
    document.removeEventListener("click", click, true);
    document.removeEventListener("keydown", key, true);
    removePicker();
  };

  const click = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element) || target === overlay || overlay.contains(target) || target === document.documentElement || target === document.body) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const selector = selectorFor(target);
    stop();
    void chrome.runtime.sendMessage({ type: "adblock.pickerResult", selector, host: location.hostname });
  };

  const key = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      stop();
    }
  };

  document.addEventListener("mousemove", move, true);
  document.addEventListener("click", click, true);
  document.addEventListener("keydown", key, true);
}

startPicker();
})();
