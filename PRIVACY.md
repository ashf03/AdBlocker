# Privacy

Adblock is a local protection tool, and its privacy posture is part of the product itself. The software is designed so that a person can block advertising and tracking without creating a new record of their browsing in someone else's service.

## Data that stays on the device

Request metadata used for blocking, cosmetic decisions, per site pause state, custom filters, allowlists, blocked counts, and optional diagnostic logs are processed and stored on the user's machine. The Chromium extension may keep this state in browser storage. The extension is not designed to upload that material to the maintainers.

## Data that leaves the device

The product needs network access for a small set of operational reasons. A source compile fetches public filter lists from the publishers of those lists or from a mirror that this project documents in the release notes. A store install already contains the compiled lists for that version.

## What this project does not collect

The maintainers do not operate an account system, a telemetry pipeline, a crash reporter that includes page URLs, or a remote configuration service that can see which sites a person visits. The project does not sell data, does not share data with advertisers, and does not build profiles of users. If a future change ever needs a network service run by this project, that change must update this document before the service ships, and the default install must remain useful without it.

## Filter list updates

List updates download filter text and related metadata during a source compile or a later extension release. The request reveals to the list host that someone fetched a public list, which is the same disclosure that occurs when any blocker updates EasyList or a similar subscription. The updater must not attach browsing history, blocked URL samples, or a stable advertising identifier to those requests.

## Logs and diagnostics

A user may enable a local request log to diagnose a broken page. That log can contain sensitive names and URLs, so it stays on the device, it is disabled by default, and the interface offers a clear way to erase it. Support requests should never ask a user to paste a full browsing log into a public issue.

## Permissions

The Chromium extension will request only the permissions required to filter requests, inject cosmetic rules, store local settings, and observe requests for the optional local request log. Permission justifications in store listings must match this document.

## Children

The project is a general purpose utility and is not directed at children. It does not knowingly collect personal information from anyone, including children.

## Changes

If the privacy behavior of the product changes, this document will change in the same release, and the README will continue to point here as the binding description of what the software does with data. The public copy of this policy is https://github.com/ashf03/AdBlocker/blob/main/PRIVACY.md.

## Chrome Web Store limited use

The use of information received from the extension's browsing related APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements. Adblock uses request metadata, page markup, and local settings only to provide its single purpose of blocking advertising, tracking, and related nuisance or malicious requests, and of hiding leftover advertising markup. That information stays on the device, and the maintainers do not receive it.
