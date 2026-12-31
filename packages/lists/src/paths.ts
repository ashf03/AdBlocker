// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { existsSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";

let cachedRoot: string | null = null;

export function findRepoRoot(start = dirname(fileURLToPath(import.meta.url))): string {
  if (cachedRoot !== null) {
    return cachedRoot;
  }
  let dir = start;
  while (true) {
    if (existsSync(join(dir, "packages/lists/catalog/default.json"))) {
      cachedRoot = dir;
      return dir;
    }
    const parent = dirname(dir);
    if (parent === dir) {
      cachedRoot = process.cwd();
      return cachedRoot;
    }
    dir = parent;
  }
}

export function resolveRepoPath(path: string): string {
  return isAbsolute(path) ? path : join(findRepoRoot(), path);
}
