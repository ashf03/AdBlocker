// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export type ListRecord = {
  id: string;
  title: string;
  sourceUrl: string;
  homepageUrl: string;
  license: string;
  attribution: string;
  updateHours: number;
  defaultEnabled: boolean;
};

export type ListCatalog = {
  version: number;
  lists: ListRecord[];
};

export const CATALOG_PATH = "packages/lists/catalog/default.json";
export const DOWNLOAD_CACHE_DIR = "var/lists";
