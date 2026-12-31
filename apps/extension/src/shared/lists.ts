// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export type CatalogList = {
  id: string;
  title: string;
  category: string;
  license: string;
  attribution: string;
  defaultEnabled: boolean;
  updateHours: number;
};

export type ListCatalog = {
  lists: CatalogList[];
};

export function defaultEnabledListIds(catalog: ListCatalog): string[] {
  return catalog.lists.filter((list) => list.defaultEnabled).map((list) => list.id);
}

export function resolveEnabledListIds(catalog: ListCatalog, storedIds: string[]): string[] {
  if (storedIds.length === 0) {
    return defaultEnabledListIds(catalog);
  }
  const known = new Set(catalog.lists.map((list) => list.id));
  return storedIds.filter((id) => known.has(id));
}

export async function loadPackagedCatalog(): Promise<ListCatalog> {
  const response = await fetch(chrome.runtime.getURL("artifacts/catalog.json"));
  if (!response.ok) {
    throw new Error("packaged list catalog is missing");
  }
  const value = (await response.json()) as { lists?: unknown };
  const lists = Array.isArray(value.lists) ? value.lists : [];
  return {
    lists: lists.flatMap((entry) => {
      if (!entry || typeof entry !== "object") {
        return [];
      }
      const record = entry as Partial<CatalogList>;
      if (typeof record.id !== "string" || typeof record.title !== "string") {
        return [];
      }
      return [
        {
          id: record.id,
          title: record.title,
          category: typeof record.category === "string" ? record.category : "unknown",
          license: typeof record.license === "string" ? record.license : "See the compiled attribution file",
          attribution: typeof record.attribution === "string" ? record.attribution : "Authors recorded in the compiled attribution file",
          defaultEnabled: record.defaultEnabled === true,
          updateHours: typeof record.updateHours === "number" ? record.updateHours : 24
        }
      ];
    })
  };
}
