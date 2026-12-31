// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import type { ListCatalog, VerifiedList } from "./model.js";

export function renderAttribution(catalog: ListCatalog, verified: VerifiedList[] = []): string {
  const verifiedById = new Map(verified.map((entry) => [entry.record.id, entry]));
  const lines = [
    "Adblock filter list attribution",
    "",
    "The Adblock software is licensed under the Apache License, Version 2.0.",
    "The filter lists below keep the licenses published by their authors.",
    "Compiled rules derived from those lists remain under the original list licenses.",
    "Each list is redistributed as a separately licensed artifact with the attribution recorded here.",
    ""
  ];

  for (const record of catalog.lists) {
    const current = verifiedById.get(record.id);
    lines.push(record.title);
    lines.push(`Identifier: ${record.id}`);
    lines.push(`Category: ${record.category}`);
    lines.push(`Default enabled: ${record.defaultEnabled ? "yes" : "no"}`);
    lines.push(`Source: ${record.sourceUrl}`);
    lines.push(`Homepage: ${record.homepageUrl}`);
    lines.push(`Authors: ${record.attribution}`);
    lines.push(`License: ${record.license}`);
    lines.push(`License URL: ${record.licenseUrl}`);
    lines.push(`Update cadence: every ${record.updateHours} hours`);
    if (current) {
      lines.push(`Fetched version: ${current.header.version ?? "unspecified"}`);
      lines.push(`Fetched title: ${current.header.title ?? record.title}`);
      lines.push(`SHA-256: ${current.meta.sha256}`);
    }
    lines.push("");
  }

  return `${lines.join("\n")}\n`;
}
