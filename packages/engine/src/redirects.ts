// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

const REDIRECTS: Record<string, string> = {
  "noop.js": "/resources/noop.js",
  noopjs: "/resources/noop.js",
  "blank-js": "/resources/noop.js",
  "1x1.gif": "/resources/1x1.gif",
  "1x1-transparent.gif": "/resources/1x1.gif",
  "noop.css": "/resources/noop.css",
  "blank-css": "/resources/noop.css",
  "noop.html": "/resources/noop.html",
  "blank-html": "/resources/noop.html",
  "noop.txt": "/resources/noop.txt",
  "noop.json": "/resources/noop.json",
  noopframe: "/resources/noop.html",
  "click2load.html": "/resources/noop.html"
};

export function redirectPath(name: string): string | null {
  return REDIRECTS[name] ?? null;
}
