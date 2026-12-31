// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { createHash } from "node:crypto";

export function extensionIdFromPublicKey(publicKeyDer: Buffer): string {
  return mapHashToId(createHash("sha256").update(publicKeyDer).digest().subarray(0, 16));
}

export function extensionIdFromPath(absolutePath: string): string {
  return mapHashToId(createHash("sha256").update(absolutePath).digest().subarray(0, 16));
}

export function originForExtensionId(id: string): string {
  return `chrome-extension://${id}/`;
}

function mapHashToId(bytes: Buffer): string {
  let id = "";
  for (const byte of bytes) {
    id += String.fromCharCode(97 + (byte >> 4));
    id += String.fromCharCode(97 + (byte & 0x0f));
  }
  return id;
}
