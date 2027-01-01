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
const notice = await readFile("NOTICE", "utf8");
if (!notice.includes("Apache License, Version 2.0") || !notice.includes("Rough.js") || !notice.includes("Patrick Hand") || !notice.includes("ATTRIBUTION.md")) {
  failures.push("NOTICE is missing the Apache license, bundled third party notices, or filter list attribution path");
}
const attribution = await readFile("packages/lists/ATTRIBUTION.md", "utf8");
if (!attribution.includes("EasyList") || !attribution.includes("uBlock Origin") || !attribution.includes("URLhaus")) {
  failures.push("filter list attribution is missing a required third party list notice");
}

if (failures.length > 0) {
  process.stderr.write(`${failures.join("\n")}\n`);
  process.exit(1);
}
process.stdout.write("license scan passed\n");
