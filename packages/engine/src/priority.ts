// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

import type { NetworkFilter } from "./model.js";

export function filterValue(filter: NetworkFilter): number {
  if (filter.isException) {
    return 400;
  }
  if (filter.important) {
    return 300;
  }
  if (filter.hostnameAnchor && !filter.isRegex) {
    return 200;
  }
  if (!filter.isRegex) {
    return 100;
  }
  return 50;
}

export function sortFiltersByValue(filters: NetworkFilter[]): NetworkFilter[] {
  return filters
    .map((filter, index) => ({ filter, index }))
    .sort((left, right) => {
      const delta = filterValue(right.filter) - filterValue(left.filter);
      return delta !== 0 ? delta : left.index - right.index;
    })
    .map((entry) => entry.filter);
}
