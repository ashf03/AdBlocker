// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export type ListHeader = {
  title: string | null;
  version: string | null;
  expires: string | null;
};

export function parseListHeader(text: string): ListHeader {
  const header: ListHeader = { title: null, version: null, expires: null };
  for (const rawLine of text.split(/\r?\n/).slice(0, 40)) {
    const match = rawLine.trim().match(/^!\s*(Title|Version|Updated|Expires)\s*:\s*(.+)$/i);
    if (!match) {
      continue;
    }
    const key = (match[1] ?? "").toLowerCase();
    const value = (match[2] ?? "").trim();
    if (key === "title") header.title = value;
    if (key === "version" || (key === "updated" && header.version === null)) header.version = value;
    if (key === "expires") header.expires = value;
  }
  return header;
}

export function looksLikeFilterList(text: string): boolean {
  return text.split(/\r?\n/).some((line) => {
    const raw = line.trim();
    return (
      raw.startsWith("||") ||
      raw.startsWith("@@") ||
      raw.includes("##") ||
      raw.startsWith("0.0.0.0") ||
      raw.startsWith("[Adblock") ||
      raw.startsWith("! Title:") ||
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw)
    );
  });
}
