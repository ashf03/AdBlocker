// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

function countedRepeatMaxima(pattern: string): number[] {
  const maxima: number[] = [];
  let inClass = false;
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index];
    if (character === "\\") {
      index += 1;
      continue;
    }
    if (inClass) {
      if (character === "]") {
        inClass = false;
      }
      continue;
    }
    if (character === "[") {
      inClass = true;
      continue;
    }
    if (character !== "{") {
      continue;
    }
    const close = pattern.indexOf("}", index);
    if (close === -1) {
      continue;
    }
    const body = pattern.slice(index + 1, close);
    const parts = body.split(",");
    const upper = parts.length === 1 ? parts[0] : parts[1] === "" ? parts[0] : parts[1];
    const value = Number(upper);
    if (Number.isFinite(value) && value > 0) {
      maxima.push(value);
    }
    index = close;
  }
  return maxima;
}

export function dnrRegexUnsupportedReason(pattern: string, caseSensitive = false): string | null {
  for (let index = 0; index < pattern.length; index += 1) {
    if (pattern.charCodeAt(index) > 127) {
      return "regular expression contains a non-ASCII character that Chromium cannot compile";
    }
  }

  let inClass = false;
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index];
    if (character === "\\") {
      const next = pattern[index + 1];
      if (!inClass && next !== undefined && next >= "1" && next <= "9") {
        return "regular expression uses a backreference that Chromium RE2 cannot compile";
      }
      index += 1;
      continue;
    }
    if (inClass) {
      if (character === "]") {
        inClass = false;
      }
      continue;
    }
    if (character === "[") {
      inClass = true;
      continue;
    }
    if (character === "(" && pattern[index + 1] === "?") {
      const rest = pattern.slice(index + 2);
      if (rest.startsWith("=") || rest.startsWith("!")) {
        return "regular expression uses lookahead that Chromium RE2 cannot compile";
      }
      if (rest.startsWith("<=") || rest.startsWith("<!")) {
        return "regular expression uses lookbehind that Chromium RE2 cannot compile";
      }
      if (rest.startsWith("#")) {
        return "regular expression uses a comment that Chromium RE2 cannot compile";
      }
    }
  }

  const repeats = countedRepeatMaxima(pattern);
  const maxRepeat = repeats.length === 0 ? 0 : Math.max(...repeats);
  const repeatSum = repeats.reduce((sum, value) => sum + value, 0);
  const largeRepeats = repeats.filter((value) => value >= 16).length;
  const compiledTooLarge =
    maxRepeat >= 40 ||
    largeRepeats >= 2 ||
    (!caseSensitive && maxRepeat >= 16 && pattern.length >= 48) ||
    (!caseSensitive && pattern.length >= 200) ||
    (!caseSensitive && repeatSum >= 25 && repeats.length >= 3 && pattern.length >= 110);
  if (compiledTooLarge) {
    return "regular expression exceeds the Chromium compiled size limit";
  }
  return null;
}
