// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { readFile } from "node:fs/promises";

const allowed = new Set(["Apache-2.0", "MIT", "BSD-2-Clause", "BSD-3-Clause", "ISC", "OFL-1.1"]);
const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
const failures = [];

for (const [name, pkg] of Object.entries(lock.packages ?? {})) {
  if (!pkg || typeof pkg !== "object" || name === "") {
    continue;
  }
  if (pkg.link) {
    continue;
  }
  const license = typeof pkg.license === "string" ? pkg.license : "";
  if (!allowed.has(license)) {
    failures.push(`${name || "root"} uses license ${license || "unknown"}`);
  }
}

const rough = await readFile("apps/extension/src/popup/lib/ROUGHJS-LICENSE.txt", "utf8");
if (!rough.includes("MIT")) {
  failures.push("Rough.js is missing its MIT license text");
}
const font = await readFile("apps/extension/src/popup/fonts/OFL.txt", "utf8");
if (!font.includes("SIL OPEN FONT LICENSE")) {
  failures.push("Patrick Hand is missing its SIL Open Font License text");
}

if (failures.length > 0) {
  process.stderr.write(`${failures.join("\n")}\n`);
  process.exit(1);
}
process.stdout.write("license scan passed\n");
