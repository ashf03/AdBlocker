# Operations

This document is the operator path for building Adblock from source, loading the Chromium extension, updating filter lists, and collecting a local diagnostic report. Every step keeps browsing data on the machine. The diagnostic report omits request logs and page history.

## Build from source

Install Node.js 22 or newer. From the repository root, install the pinned JavaScript dependencies and build every workspace:

```
npm ci
npm run build
npm test
```

`npm run prod` builds, tests, and compiles the default filter lists in that order. Compilation downloads only the enabled public lists over HTTPS, verifies each payload, and activates a new bundle only after compilation succeeds. A failed download or verification leaves the previously activated artifacts in place. The previous compiled bundle is also kept under `var/compiled/previous` so a later publish failure can restore it.

The Chromium extension needs its compiled artifacts before it can load. Run `npm run compile-lists` after the first checkout if `apps/extension/artifacts` is empty.

## Load the extension

Package an unpacked development directory, a store zip, and a signed CRX with:

```
npm run package-extension
```

The unpacked extension is written to `var/package/unpacked`. In Chrome or Chromium, open the extensions page, enable developer mode, and load that directory. The local signing key stays in `secrets/extension.pem` and is never committed.

The store zip is the package that a Chromium store signs on upload. Installing the extension is the complete product path. Pause, allowlists, custom filters, the element picker, and the request log are available from the popup without any extra installer.

## Update lists

From a source checkout, compile the current subscriptions with:

```
npm run compile-lists
```

The extension keeps packaged browser rules until a new compile finishes and a new package is loaded. After an unpacked development refresh, reload the extension if the compile report says the static rulesets changed. A store release ships the lists that were compiled for that version.

## Collect a local diagnostic report

Write a report that stays on the machine with:

```
npm run diagnose
```

The default path is `var/diagnostic-report.txt`. The report records tool versions and compiled list counts. It does not include the request log or browsing history. If a page is broken, keep the request log on the machine and share only the diagnostic report unless you choose to inspect the log yourself.

## Verification commands

These commands check the unpacked extension on this machine:

```
npm run package-extension
npm run verify:extension
```

`verify:extension` loads the unpacked extension in Chrome, checks a default cosmetic hide and a blocked advertising request, pauses the test site, applies a custom filter, and confirms that a failed list update leaves the previous artifacts in place.
