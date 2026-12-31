// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export function isSafeSelector(selector: string): boolean {
  const trimmed = selector.trim();
  if (trimmed === "" || trimmed.length > 500) {
    return false;
  }
  return !/[{};]|##|#@#|#\?#|#\$#|#%#/.test(trimmed);
}

export function cosmeticFilterFor(host: string, selector: string): string | null {
  const normalizedHost = host.trim().toLowerCase().replace(/\.$/, "");
  const trimmed = selector.trim();
  if (normalizedHost === "" || !isSafeSelector(trimmed)) {
    return null;
  }
  return `${normalizedHost}##${trimmed}`;
}
