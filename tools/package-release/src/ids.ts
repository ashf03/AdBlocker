// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { createHash } from "node:crypto";

export function extensionIdFromPublicKey(publicKeyDer: Buffer): string {
  let id = "";
  for (const byte of createHash("sha256").update(publicKeyDer).digest().subarray(0, 16)) {
    id += String.fromCharCode(97 + (byte >> 4));
    id += String.fromCharCode(97 + (byte & 0x0f));
  }
  return id;
}
