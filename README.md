# Adblock

Adblock is an open source Chromium extension that blocks advertising, tracking, and related nuisance traffic inside the browser. The project is written for production use from the first commit, and the shipped product is the store extension package itself.

The Chromium extension handles page level work through declarative network rules, cosmetic hiding of leftover advertising markup, scriptlet injection where a site tries to reinsert ads or detect a blocker, and per site controls that the user can change without restarting the browser. Everything required for protection ships inside that extension package.

This repository is maintained by ash manvi and is licensed under the Apache License, Version 2.0. Filter lists that the project consumes keep the licenses published by their authors, and attribution for those lists will ship with every release that redistributes or adapts them.

## Project status

The first public release is version 0.1.0. The repository contains the open source foundation, the locked production layout, the defined data flow, the Manifest V3 quota design, a production filter engine, a default public list catalog with separately licensed attribution, and a Chromium extension that loads compiled rulesets, applies user filters and temporary exceptions, and injects cosmetics and scriptlets only on pages that remain protected. Privacy, security, and operator paths are enforced in code, tests, and continuous integration. Store listing text and screenshots live in `store/STORE.md`.

## Layout

The shared TypeScript filter engine lives in `packages/engine`. It parses Adblock Plus and uBlock Origin network, cosmetic, and scriptlet filters, compiles declarativeNetRequest rules, and generates cosmetic documents. List catalog and update tooling live in `packages/lists` and `tools/compile-lists`, with the catalog file at `packages/lists/catalog/default.json` and downloaded material kept under `var/lists`.

The Chromium extension lives in `apps/extension` and is a Manifest V3 package with a background service worker, cosmetic content script, popup with protection and settings tabs, element picker, and request log. Release packaging lives in `packaging/release`. `tools/package-release` assembles an unpacked development directory, a store zip, and a signed CRX from the built extension.

Tests sit beside the packages they cover, and `tests/integration` checks that the locked component paths remain present.

## Data flow

List updates begin with the catalog in `packages/lists/catalog/default.json`. The default enabled set covers advertising, privacy, malware, and compatibility through EasyList, EasyPrivacy, the uBlock Origin lists, and the Online Malicious URL Blocklist. Regional lists for India, Germany, China, France, and Russian language sites stay in the catalog and remain off by default. Each list record stores the source URL, homepage, license, license URL, attribution, update cadence, and minimum payload size. Each enabled HTTPS subscription is downloaded into a staging file under `var/lists`, checked against Content-Length when the server provides an uncompressed length, verified, and only then moved into the cache. A list that is still inside its update cadence is reused from cache. Verification rejects empty payloads, checksum mismatches, truncated files, payloads smaller than the catalog minimum, pinned checksum failures, HTML error pages, payloads that lack recognizable filter syntax, and lists that omit both a title and a version. A failed download or verification leaves the previously activated artifacts in place.

The project software stays under the Apache License, Version 2.0. The filter lists keep the licenses published by their authors and ship as separately licensed artifacts. Attribution for those authors and licenses is recorded in `packages/lists/ATTRIBUTION.md` and is written into every compiled bundle as `ATTRIBUTION.txt`.

Verified list text and any custom filters are parsed and compiled by `packages/engine`. The parser keeps hostname anchors, regular expressions, exception markers, resource types, initiator domains, destination domains, third party flags, `$important`, `$redirect`, `$document`, `$cname`, and `$badfilter` cancellations. Regular expressions that Chromium RE2 cannot compile, including lookahead, lookbehind, backreferences, non-ASCII patterns, and patterns whose compiled memory would exceed 2,048 bytes, are rejected and recorded in the compile report so that a static ruleset can still load. Compilation writes those patterns without an inline case-insensitive prefix, and Chromium matches them without regard to case unless the original filter requested `$match-case`. The cosmetic content script is emitted as a classic script so that Chromium can inject it without treating the file as a module. Cosmetic parsing keeps generic hides, site specific hides, exception hides, style rules, and procedural selectors. Scriptlet parsing resolves uBlock Origin aliases onto a reviewed library and rejects names that the library does not implement. Compilation writes a staging bundle, then atomically activates it under `var/compiled/active`. That bundle contains the declarativeNetRequest ruleset with stable identifiers, cosmetic CSS and the host specific cosmetic document, compiled scriptlets, and a report of accepted rules, rejected rules, list versions, and quota pressure. The same activation copies browser artifacts into `apps/extension/artifacts`.

The extension loads a compact artifact index at startup, enables the packaged static rulesets, and applies compiled overflow plus user filters as dynamic rules. Redirect filters resolve onto bundled extension resources. Custom filters saved in the user interface take effect immediately as dynamic network rules and extra cosmetic selectors, and the next catalog compilation also consumes the toolchain custom filter file. Pause, global disable, and allowlisted sites become high priority session rules that match the document request for that host, and cosmetic styles plus scriptlets are registered only for pages that remain protected. The background worker recovers from quota exhaustion by enabling only the static rulesets the browser will accept, then by dropping compiled dynamic overflow before it drops user filters. The packaged artifacts stay in force until a new extension package is installed. The popup reads that shared state, writes allowlist and custom filter changes, and asks the background worker to reapply policy. The popup shows whether protection is active, paused, allowlisted, or turned off, reports how many requests Chromium blocked or redirected on the current tab, and offers pause. A settings tab in the same popup holds the allowlist, custom filters, the packaged list set, the compiled list report, and the request log control. The popup is drawn as a paper sketchbook, with Rough.js supplying the hand-drawn frames and the cartoon cat, and with the Patrick Hand typeface used for the labels. The protection tab can start an element picker on the current page, and a picked selector is stored locally as a host specific cosmetic filter. The request log stays on the machine, remains off until the user enables it, and can be cleared from the log page.

`npm run package-extension` builds the extension, compiles the default lists, and writes an unpacked development directory under `var/package/unpacked`, a store zip named `adblock-extension.zip`, and a signed CRX. Load the unpacked directory from Chromium's extension page during development. The store zip is the package that a Chromium store signs on upload. The local signing key stays in `secrets/extension.pem` and is never committed.

## Manifest V3 quotas

Chromium guarantees each extension 30,000 static declarativeNetRequest rules, with a shared global pool of 300,000 static rules beyond that guarantee. An extension may declare 100 static rulesets and enable 50 of them at once. Dynamic rules are capped at 30,000 safe rules, of which at most 5,000 may be unsafe actions such as redirect. Session rules are capped at 5,000. Regular expression rules are capped at 1,000 in the static set, 1,000 in the dynamic set, and 1,000 in the session set, and each regular expression must stay within 2,048 compiled bytes. At most 5,000 static rules may be disabled individually.

Compilation packs static rules across the shared 300,000 rule pool, splits those rules into rulesets of 30,000, and leaves the first ruleset enabled as the guaranteed core. The extension then enables additional packaged rulesets only while the browser still has static quota available, and it falls back to the guaranteed core if enabling a larger set fails. Compilation keeps 2,000 dynamic rules in reserve for filters the user adds later, and it leaves the entire session quota for pause, disable, and allowlist policy. Filters are ranked so that exceptions and `$important` rules are kept first, then hostname anchored blocks, then other ordinary network filters, and regular expressions last. Overflow that still fits moves into the dynamic ruleset. Any other filter that cannot fit is rejected with an explicit quota reason, and the report always includes static, dynamic, and regular expression pressure so that a dropped rule is never silent.

## Goals

The product is meant to be strong enough for everyday browsing on Chromium based browsers. Users should be able to inspect what was blocked, pause protection on a single site, keep custom filters, and install the extension without handing browsing history to this project. The software should fail closed on its own components when a filter update is corrupt, so that a bad compile never silently replaces the lists already protecting the browser.

## Privacy

Blocking decisions are made on the user's machine. The project does not operate a telemetry backend, does not sell or share browsing data, and does not require an account. Network access from the product is limited to fetching signed or checksum verified filter lists during a source compile. The privacy commitments that bind the implementation are written in [PRIVACY.md](PRIVACY.md). Building from source, loading the extension, updating lists, and collecting a local diagnostic report are described in [OPERATIONS.md](OPERATIONS.md).

## Security

Security issues should be reported through the private form at https://github.com/ashf03/AdBlocker/security/advisories/new so that a fix can be prepared before details are published, and reports should stay private until that fix is available to users. The full policy is in [SECURITY.md](SECURITY.md).

## Support

Install questions, broken pages, and other product help belong in [SUPPORT.md](SUPPORT.md). Public defects and feature requests go to https://github.com/ashf03/AdBlocker/issues, and suspected vulnerabilities stay on the private security form.

## Contributing

Contributions are welcome under the Apache License, Version 2.0. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a change, and follow the community standards in [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) in every issue, review, and discussion.

## License

Copyright 2026 ash manvi

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) for the full terms and [NOTICE](NOTICE) for the third party notices that ship with the extension. The popup bundles Rough.js 4.6.6 under the MIT License, with the license text in `apps/extension/src/popup/lib/ROUGHJS-LICENSE.txt`, and it bundles the Patrick Hand typeface under the SIL Open Font License, with the license text in `apps/extension/src/popup/fonts/OFL.txt`. Filter list authors and licenses are recorded in [packages/lists/ATTRIBUTION.md](packages/lists/ATTRIBUTION.md).
