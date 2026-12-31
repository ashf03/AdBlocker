# Adblock

Adblock is an open source blocking system that combines a Chromium extension with a local DNS and network filter so that advertising, tracking, and related nuisance traffic can be stopped both inside the browser and across the rest of the machine. The project is written for production use from the first commit, and every shipped component is expected to be complete, documented, and safe to run on a daily driver.

The Chromium extension handles page level work that a DNS resolver cannot see, including request filtering through declarative network rules, cosmetic hiding of leftover advertising markup, scriptlet injection where a site tries to reinsert ads or detect a blocker, and per site controls that the user can change without restarting the browser. The local network service sits beside the extension and blocks known advertising and tracking names before a connection is made, which covers applications and browser traffic that never pass through extension APIs. The two layers share one filter engine so that list updates, allowlists, and diagnostics stay consistent.

This repository is maintained by ash manvi and is licensed under the Apache License, Version 2.0. Filter lists that the project consumes keep the licenses published by their authors, and attribution for those lists will ship with every release that redistributes or adapts them.

## Project status

The repository currently contains the open source foundation and the locked production layout. Filter compilation, full list subscriptions, and DNS query handling continue from that layout.

## Layout

The shared TypeScript filter engine lives in `packages/engine`, and it owns the compiled artifact model plus the Chromium declarativeNetRequest quotas that later compilation must respect. List catalog and update tooling live in `packages/lists` and `tools/compile-lists`, with the catalog file at `packages/lists/catalog/default.json` and downloaded material kept under `var/lists`. The versioned local control protocol lives in `packages/control` and is shared by the native host and the daemon.

The Chromium extension lives in `apps/extension` and is a Manifest V3 package with a background service worker, cosmetic content script, popup, settings page, element picker, and request log. The local DNS and network service lives in `apps/daemon` as the `adblockd` process, and the Chromium native messaging host lives in `apps/native-host` as `adblock-nmh`. Release packaging lives in `packaging`, including the macOS launch daemon, native messaging manifest, install paths, and artifact names, while `tools/package-release` checks that those inputs are present before a release is assembled.

Tests sit beside the packages they cover, and `tests/integration` checks that the locked component paths remain present.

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
