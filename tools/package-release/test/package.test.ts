// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";
import { signCrx3, publicKeyDer } from "../src/crx.ts";
import { extensionIdFromPath, extensionIdFromPublicKey, originForExtensionId } from "../src/ids.ts";

test("extension identifiers are 32 lowercase letters derived from the public key or path", () => {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const id = extensionIdFromPublicKey(publicKeyDer(pem));
  assert.match(id, /^[a-p]{32}$/);
  assert.equal(originForExtensionId(id), `chrome-extension://${id}/`);
  assert.match(extensionIdFromPath("/tmp/adblock-unpacked"), /^[a-p]{32}$/);
});

test("a signed CRX3 package starts with the Chromium magic header", () => {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const crx = signCrx3(Buffer.from("PK\u0003\u0004store-zip"), pem);
  assert.equal(crx.subarray(0, 4).toString("ascii"), "Cr24");
  assert.equal(crx.readUInt32LE(4), 3);
  assert.equal(crx.subarray(crx.length - 13).toString("utf8").includes("store-zip"), true);
});
