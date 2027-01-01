// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const skip = new Set([".git", "node_modules", "var", "bin", "dist", "artifacts", "coverage"]);
const patterns = [
  /BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY/,
  /AKIA[0-9A-Z]{16}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /xox[baprs]-[A-Za-z0-9-]{10,}/,
  /AIza[0-9A-Za-z\-_]{20,}/
];
const findings = [];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (skip.has(entry.name) || entry.name === "secrets") {
      continue;
    }
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(path);
      continue;
    }
    if (/\.(png|jpg|jpeg|gif|woff2|crx|zip)$/i.test(entry.name)) {
      continue;
    }
    const info = await stat(path);
    if (info.size > 2_000_000) {
      continue;
    }
    const text = await readFile(path, "utf8");
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        findings.push(`${path} matches ${pattern}`);
      }
    }
    if (/\.(pem|p12|key)$/i.test(entry.name)) {
      findings.push(`${path} is a secret-bearing file that must stay untracked`);
    }
  }
}

await walk(".");
if (findings.length > 0) {
  process.stderr.write(`${findings.join("\n")}\n`);
  process.exit(1);
}
process.stdout.write("secret scan passed\n");
