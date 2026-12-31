// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import { createHash, createPrivateKey, createPublicKey, sign, type KeyObject } from "node:crypto";

function encodeVarint(value: number): Buffer {
  const bytes: number[] = [];
  let current = value;
  while (current >= 0x80) {
    bytes.push((current & 0x7f) | 0x80);
    current >>>= 7;
  }
  bytes.push(current);
  return Buffer.from(bytes);
}

function encodeLengthDelimited(fieldNumber: number, payload: Buffer): Buffer {
  return Buffer.concat([encodeVarint((fieldNumber << 3) | 2), encodeVarint(payload.length), payload]);
}

function encodeSignedData(crxId: Buffer): Buffer {
  return encodeLengthDelimited(1, crxId);
}

function encodeProof(publicKey: Buffer, signature: Buffer): Buffer {
  return Buffer.concat([encodeLengthDelimited(1, publicKey), encodeLengthDelimited(2, signature)]);
}

function encodeHeader(proof: Buffer, signedHeaderData: Buffer): Buffer {
  return Buffer.concat([encodeLengthDelimited(2, proof), encodeLengthDelimited(10000, signedHeaderData)]);
}

export function publicKeyDer(privateKeyPem: string): Buffer {
  return createPublicKey(createPrivateKey(privateKeyPem)).export({ type: "spki", format: "der" }) as Buffer;
}

export function signCrx3(zipBytes: Buffer, privateKeyPem: string): Buffer {
  const privateKey = createPrivateKey(privateKeyPem);
  const publicKey = publicKeyDer(privateKeyPem);
  const crxId = createHash("sha256").update(publicKey).digest().subarray(0, 16);
  const signedHeaderData = encodeSignedData(crxId);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(signedHeaderData.length);
  const signedPayload = Buffer.concat([Buffer.from("CRX3 SignedData\0"), size, signedHeaderData, zipBytes]);
  const signature = sign("sha256", signedPayload, privateKey as KeyObject);
  const header = encodeHeader(encodeProof(publicKey, signature), signedHeaderData);
  const prefix = Buffer.alloc(12);
  prefix.write("Cr24", 0, "ascii");
  prefix.writeUInt32LE(3, 4);
  prefix.writeUInt32LE(header.length, 8);
  return Buffer.concat([prefix, header, zipBytes]);
}
