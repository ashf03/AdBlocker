// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { resolveRepoPath } from "@adblock/lists";

const TRANSPARENT_GIF = Uint8Array.from([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00, 0xff, 0xff, 0xff, 0x00, 0x00, 0x00, 0x21, 0xf9,
  0x04, 0x01, 0x00, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02, 0x44, 0x01, 0x00,
  0x3b
]);

export async function writeRedirectResources(root = "apps/extension/resources"): Promise<void> {
  const resolvedRoot = resolveRepoPath(root);
  await mkdir(resolvedRoot, { recursive: true });
  root = resolvedRoot;
  await writeFile(join(root, "noop.js"), "// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.\nvoid 0;\n", "utf8");
  await writeFile(join(root, "noop.css"), "/* Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0. */\n", "utf8");
  await writeFile(
    join(root, "noop.html"),
    "<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\" />\n    <title></title>\n  </head>\n  <body></body>\n</html>\n",
    "utf8"
  );
  await writeFile(join(root, "noop.txt"), "", "utf8");
  await writeFile(join(root, "noop.json"), "{}\n", "utf8");
  await writeFile(join(root, "1x1.gif"), TRANSPARENT_GIF);
}
