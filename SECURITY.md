# Security Policy

Adblock sits on a sensitive boundary, because it can observe request metadata inside the browser and inject content into pages. We treat defects in those paths as security issues even when they do not look like a classic remote exploit, and we ask reporters to give us a chance to ship a fix before details are published.

## Supported versions

Version 0.1.x is the supported line for the first public release, and security fixes for that line will land on the default branch and in a later 0.1 patch release when a fix is ready. Support for 0.1.x continues until a later tagged release line is published, and this section will then name the replacement support window.

## How to report a vulnerability

Please report suspected vulnerabilities through the private form at https://github.com/ashf03/AdBlocker/security/advisories/new, and keep the details out of public issues, discussions, and social posts until a fix is available. That form is the private vulnerability reporting path for this repository. If the form is unavailable, open a public issue that asks for a private contact and leave the vulnerability details out of that issue.

A useful report includes the affected component, such as the Chromium extension or the list updater, the version or commit, the environment, the impact you observed, and the smallest set of steps that reproduces the issue. Proof of concept material is welcome when it stays within systems you own or are authorized to test. Please avoid accessing data that is not yours, degrading service for other people, or publishing exploit details while a fix is in progress.

## What to expect

Maintainers will acknowledge a complete report within seven days, share a severity assessment when they have reproduced or otherwise confirmed the issue, and keep you informed while a fix is prepared. If the report is accepted, we will coordinate a disclosure date with you, credit you in the advisory unless you ask to remain unnamed, and publish the advisory after users have a reasonable chance to update. If the report is declined, we will explain why, for example because the behavior is intended, because it requires privileges the product already grants the local user, or because it falls outside this repository.

## Scope

In scope issues include remote or local code execution, bypasses that let a page disable protection without the user's consent, leakage of browsing history or request logs, unsafe handling of filter list updates, and injection through extension pages.

Out of scope issues include attacks that require an already fully compromised administrator account, social engineering of the user, vulnerabilities in Chromium itself, and blocking failures that are ordinary filter misses without a security impact. Filter misses are still valuable, and they belong in the public issue tracker unless they also create a security bypass.

## Safe harbor

We will not pursue legal action against people who research and report vulnerabilities in good faith under this policy, who avoid privacy violations and service disruption, and who give us time to remediate. This safe harbor covers only this project and does not bind third party list authors, browser vendors, or hosting providers.

## Hardening expectations

The implementation is expected to keep browsing data on the device, to verify filter list updates before activation, and to keep the extension permissions limited to filtering, storage, injection, and the optional local request log. Changes that expand the privilege of any component must document that expansion in the same change.
