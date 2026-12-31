# Adblock

Adblock is an open source blocking system that combines a Chromium extension with a local DNS and network filter so that advertising, tracking, and related nuisance traffic can be stopped both inside the browser and across the rest of the machine. The project is written for production use from the first commit, and every shipped component is expected to be complete, documented, and safe to run on a daily driver.

The Chromium extension handles page level work that a DNS resolver cannot see, including request filtering through declarative network rules, cosmetic hiding of leftover advertising markup, scriptlet injection where a site tries to reinsert ads or detect a blocker, and per site controls that the user can change without restarting the browser. The local network service sits beside the extension and blocks known advertising and tracking names before a connection is made, which covers applications and browser traffic that never pass through extension APIs. The two layers share one filter engine so that list updates, allowlists, and diagnostics stay consistent.

This repository is maintained by ash manvi and is licensed under the Apache License, Version 2.0. Filter lists that the project consumes keep the licenses published by their authors, and attribution for those lists will ship with every release that redistributes or adapts them.

## Project status

The repository currently contains the open source foundation, the locked production layout, the defined data flow, the Manifest V3 quota design, the macOS privilege boundary for DNS, a production filter engine, a default public list catalog with separately licensed attribution, and a Chromium extension that loads compiled rulesets, applies user filters and temporary exceptions, and injects cosmetics and scriptlets only on pages that remain protected. Live DNS query serving continues from that base.

## Layout

The shared TypeScript filter engine lives in `packages/engine`. It parses Adblock Plus and uBlock Origin network, cosmetic, and scriptlet filters, compiles declarativeNetRequest rules, generates cosmetic documents, and extracts hostname rules for DNS enforcement. List catalog and update tooling live in `packages/lists` and `tools/compile-lists`, with the catalog file at `packages/lists/catalog/default.json` and downloaded material kept under `var/lists`. The versioned local control protocol lives in `packages/control` and is shared by the native host and the daemon.

The Chromium extension lives in `apps/extension` and is a Manifest V3 package with a background service worker, cosmetic content script, popup, settings page, element picker, and request log. The local DNS and network service lives in `apps/daemon` as the `adblockd` process, and the Chromium native messaging host lives in `apps/native-host` as `adblock-nmh`. Release packaging lives in `packaging`, including the macOS launch daemon, native messaging manifest, install paths, and artifact names, while `tools/package-release` checks that those inputs are present before a release is assembled.

Tests sit beside the packages they cover, and `tests/integration` checks that the locked component paths remain present.

## Data flow

List updates begin with the catalog in `packages/lists/catalog/default.json`. The default enabled set covers advertising, privacy, malware, and compatibility through EasyList, EasyPrivacy, the uBlock Origin lists, and the Online Malicious URL Blocklist. Regional lists for India, Germany, China, France, and Russian language sites stay in the catalog and remain off until they are enabled. Each list record stores the source URL, homepage, license, license URL, attribution, update cadence, and minimum payload size. Each enabled HTTPS subscription is downloaded into a staging file under `var/lists`, checked against Content-Length when the server provides an uncompressed length, verified, and only then moved into the cache. A list that is still inside its update cadence is reused from cache. Verification rejects empty payloads, checksum mismatches, truncated files, payloads smaller than the catalog minimum, pinned checksum failures, HTML error pages, payloads that lack recognizable filter syntax, and lists that omit both a title and a version. A failed download or verification leaves the previously activated artifacts in place.

The project software stays under the Apache License, Version 2.0. The filter lists keep the licenses published by their authors and ship as separately licensed artifacts. Attribution for those authors and licenses is recorded in `packages/lists/ATTRIBUTION.md` and is written into every compiled bundle as `ATTRIBUTION.txt`.

Verified list text and any custom filters are parsed and compiled by `packages/engine`. The parser keeps hostname anchors, regular expressions, exception markers, resource types, initiator domains, destination domains, third party flags, `$important`, `$redirect`, `$document`, `$cname`, and `$badfilter` cancellations. Regular expressions that Chromium RE2 cannot compile, including lookahead, lookbehind, backreferences, non-ASCII patterns, and patterns whose compiled memory would exceed 2,048 bytes, are rejected and recorded in the compile report so that a static ruleset can still load. Compilation writes those patterns without an inline case-insensitive prefix, and Chromium matches them without regard to case unless the original filter requested `$match-case`. The cosmetic content script is emitted as a classic script so that Chromium can inject it without treating the file as a module. Cosmetic parsing keeps generic hides, site specific hides, exception hides, style rules, and procedural selectors. Scriptlet parsing resolves uBlock Origin aliases onto a reviewed library and rejects names that the library does not implement. Compilation writes a staging bundle, then atomically activates it under `var/compiled/active`. That bundle contains the declarativeNetRequest ruleset with stable identifiers, cosmetic CSS and the host specific cosmetic document, compiled scriptlets, the hostname document with wildcard, exception, and CNAME names, and a report of accepted rules, rejected rules, list versions, and quota pressure. The same activation copies browser artifacts into `apps/extension/artifacts` and the hostname document into `var/daemon/hostnames.json` for the local service.

The extension loads a compact artifact index at startup, enables the packaged static rulesets, and applies compiled overflow plus user filters as dynamic rules. Redirect filters resolve onto bundled extension resources. Custom filters saved in the user interface take effect immediately as dynamic network rules and extra cosmetic selectors, and the next catalog compilation also consumes the toolchain custom filter file. Pause, global disable, and allowlisted sites become high priority session rules that match the document request for that host, and cosmetic styles plus scriptlets are registered only for pages that remain protected. The background worker recovers from quota exhaustion by enabling only the static rulesets the browser will accept, then by dropping compiled dynamic overflow before it drops user filters. A list update alarm asks the native host to refresh subscriptions when that host is reachable, and the packaged artifacts stay in force when the host is absent. The popup and settings pages read that shared state, write allowlist and custom filter changes, and ask the background worker to reapply policy.

When the native host is reachable, the background worker forwards the combined pause and allowlist to `adblockd`. The daemon reloads `hostnames.json` on refresh, refuses to block allowlisted or paused names, and uses the same hostname document that compilation produced. The user interface stays fully usable when the native service is absent, and it reports that the browser layer is still enforcing on its own.

## Manifest V3 quotas

Chromium guarantees each extension 30,000 static declarativeNetRequest rules, with a shared global pool of 300,000 static rules beyond that guarantee. An extension may declare 100 static rulesets and enable 50 of them at once. Dynamic rules are capped at 30,000 safe rules, of which at most 5,000 may be unsafe actions such as redirect. Session rules are capped at 5,000. Regular expression rules are capped at 1,000 in the static set, 1,000 in the dynamic set, and 1,000 in the session set, and each regular expression must stay within 2,048 compiled bytes. At most 5,000 static rules may be disabled individually.

Compilation packs static rules across the shared 300,000 rule pool, splits those rules into rulesets of 30,000, and leaves the first ruleset enabled as the guaranteed core. The extension then enables additional packaged rulesets only while the browser still has static quota available, and it falls back to the guaranteed core if enabling a larger set fails. Compilation keeps 2,000 dynamic rules in reserve for filters the user adds later, and it leaves the entire session quota for pause, disable, and allowlist policy. Filters are ranked so that exceptions and `$important` rules are kept first, then hostname anchored blocks, then other ordinary network filters, and regular expressions last. Overflow that still fits moves into the dynamic ruleset. A hostname filter that cannot fit either declarative quota is kept for DNS enforcement and is recorded in the compile report. Any other filter that cannot fit is rejected with an explicit quota reason, and the report always includes static, dynamic, and regular expression pressure so that a dropped rule is never silent.

## macOS process boundary

`adblockd` is the only process that may bind DNS, and it does that as root on `127.0.0.1:53` only after `dnsReady` is true. After the sockets are bound, the daemon drops to the `_adblock` user. The native messaging host runs as the logged-in user and talks to the daemon over `/var/run/adblock/adblockd.sock`. Only the installer scripts call `networksetup`, and they save the previous DNS servers before any switch.

Install copies the binaries, creates the service user and directories, starts the LaunchDaemon, and waits for a health check. System DNS is pointed at localhost only when the daemon reports that DNS serving is ready and the health check passes. Until that happens, install leaves the user's current DNS servers untouched. Update replaces binaries, restarts the daemon, and restores the saved DNS servers if the new process fails its health check. Uninstall restores the saved DNS servers first, then stops the daemons and removes the installed files. A watchdog runs every 30 seconds and restores the saved DNS servers if DNS was switched and the local resolver is no longer healthy, so a crashed daemon cannot leave the machine without name resolution.

## Goals

The product is meant to be strong enough for everyday browsing on Chromium based browsers, with a second layer that still protects the machine when a page finds a way around in browser rules. Users should be able to inspect what was blocked, pause protection on a single site, subscribe to maintained public lists, and update those lists without handing browsing history to this project. The software should fail closed on its own components when a filter update is corrupt, and it should fail open for the user's connectivity when the local resolver cannot answer, so that a broken install never silently takes the machine offline.

## Privacy

Blocking decisions are made on the user's machine. The project does not operate a telemetry backend, does not sell or share browsing data, and does not require an account. Network access from the product is limited to fetching signed or checksum verified filter lists and to the DNS lookups that the local resolver must forward after a name has been allowed. The privacy commitments that bind the implementation are written in [PRIVACY.md](PRIVACY.md).

## Security

Security issues should be reported through the process in [SECURITY.md](SECURITY.md) so that a fix can be prepared before details are published, and reports should stay private until that fix is available to users.

## Contributing

Contributions are welcome under the Apache License, Version 2.0. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a change, and follow the community standards in [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) in every issue, review, and discussion.

## License

Copyright 2026 ash manvi

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) for the full terms.
