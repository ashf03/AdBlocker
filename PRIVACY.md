# Privacy

Adblock is a local protection tool, and its privacy posture is part of the product itself. The software is designed so that a person can block advertising and tracking without creating a new record of their browsing in someone else's service.

## Data that stays on the device

Request metadata used for blocking, cosmetic decisions, per site pause state, custom filters, allowlists, blocked counts, and optional diagnostic logs are processed and stored on the user's machine. The Chromium extension may keep this state in browser storage, and the local network service may keep resolver configuration and an optional query log on disk. Neither component is designed to upload that material to the maintainers.

## Data that leaves the device

The product needs network access for a small set of operational reasons. It fetches public filter lists from the publishers of those lists or from a mirror that this project documents in the release notes. The local resolver forwards allowed DNS queries to the upstream resolvers that the user or the operating system already chose. Those upstream parties see the names that were allowed, which is inherent to DNS, and this project does not add an extra analytics hop in front of them.

## What this project does not collect

The maintainers do not operate an account system, a telemetry pipeline, a crash reporter that includes page URLs, or a remote configuration service that can see which sites a person visits. The project does not sell data, does not share data with advertisers, and does not build profiles of users. If a future change ever needs a network service run by this project, that change must update this document before the service ships, and the default install must remain useful without it.

## Filter list updates

List updates download filter text and related metadata. The request reveals to the list host that someone fetched a public list, which is the same disclosure that occurs when any blocker updates EasyList or a similar subscription. The updater must not attach browsing history, blocked URL samples, or a stable advertising identifier to those requests.

## Logs and diagnostics

A user may enable a local request log or DNS query log to diagnose a broken page. Those logs can contain sensitive names and URLs, so they stay on the device, they are disabled by default once the product ships a user interface for them, and the interface must offer a clear way to erase them. Support requests should never ask a user to paste a full browsing log into a public issue.

## Permissions

The Chromium extension will request only the permissions required to filter requests, inject cosmetic rules, store local settings, talk to the optional native host, fetch list updates, and observe requests for the optional local request log. The local service will request only the privileges required to answer DNS queries and to apply the user's chosen resolver configuration. Permission justifications in store listings must match this document.

## Children

The project is a general purpose utility and is not directed at children. It does not knowingly collect personal information from anyone, including children.

## Changes

If the privacy behavior of the product changes, this document will change in the same release, and the README will continue to point here as the binding description of what the software does with data.
