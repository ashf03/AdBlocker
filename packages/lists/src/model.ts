// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

export type ListCategory = "advertising" | "privacy" | "malware" | "regional" | "compatibility";

export type ListRecord = {
  id: string;
  title: string;
  sourceUrl: string;
  homepageUrl: string;
  license: string;
  licenseUrl: string;
  attribution: string;
  updateHours: number;
  defaultEnabled: boolean;
  category: ListCategory;
  redistribution: "separate-license";
  minBytes: number;
  sha256?: string;
};

export type ListCatalog = {
  version: number;
  lists: ListRecord[];
};

export type DownloadMeta = {
  id: string;
  sourceUrl: string;
  sha256: string;
  bytes: number;
  fetchedAt: string;
  etag: string | null;
};

export type VerifiedList = {
  record: ListRecord;
  text: string;
  meta: DownloadMeta;
  header: {
    title: string | null;
    version: string | null;
    expires: string | null;
  };
};

export const CATALOG_PATH = "packages/lists/catalog/default.json";
export const DOWNLOAD_CACHE_DIR = "var/lists";
export const COMPILED_DIR = "var/compiled";
export const ACTIVE_ARTIFACT_DIR = "var/compiled/active";
export const CUSTOM_FILTERS_PATH = "var/custom-filters.txt";
