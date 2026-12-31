# Security Policy

Adblock sits on a sensitive boundary, because it can observe request metadata inside the browser, change how names resolve on the machine, and inject content into pages. We treat defects in those paths as security issues even when they do not look like a classic remote exploit, and we ask reporters to give us a chance to ship a fix before details are published.

## Supported versions

Until the first public tagged release, only the current default branch is supported, and fixes will land there. After the first release, this section will name each supported line and the date on which security fixes for that line will stop.

## How to report a vulnerability

Please report suspected vulnerabilities through a private channel, and keep the details out of public issues, discussions, and social posts until a fix is available. Use GitHub private vulnerability reporting on this repository when that feature is available. If private reporting is not available, contact the repository owner and put the words security report in the subject so that the message is handled ahead of ordinary mail.

A useful report includes the affected component, such as the Chromium extension, the native messaging host, the local DNS service, or the list updater, the version or commit, the environment, the impact you observed, and the smallest set of steps that reproduces the issue. Proof of concept material is welcome when it stays within systems you own or are authorized to test. Please avoid accessing data that is not yours, degrading service for other people, or publishing exploit details while a fix is in progress.

## What to expect

Maintainers will acknowledge a complete report within seven days, share a severity assessment when they have reproduced or otherwise confirmed the issue, and keep you informed while a fix is prepared. If the report is accepted, we will coordinate a disclosure date with you, credit you in the advisory unless you ask to remain unnamed, and publish the advisory after users have a reasonable chance to update. If the report is declined, we will explain why, for example because the behavior is intended, because it requires privileges the product already grants the local user, or because it falls outside this repository.

## Scope

In scope issues include remote or local code execution, privilege escalation through the native host or DNS service, bypasses that let a page disable protection without the user's consent, leakage of browsing history or DNS query logs, unsafe handling of filter list updates, injection through extension pages or native messages, and installer or updater behavior that leaves the machine in a compromised or unresolved state.

Out of scope issues include attacks that require an already fully compromised administrator account, social engineering of the user, vulnerabilities in Chromium itself, and blocking failures that are ordinary filter misses without a security impact. Filter misses are still valuable, and they belong in the public issue tracker unless they also create a security bypass.

## Safe harbor

We will not pursue legal action against people who research and report vulnerabilities in good faith under this policy, who avoid privacy violations and service disruption, and who give us time to remediate. This safe harbor covers only this project and does not bind third party list authors, browser vendors, or hosting providers.

## Hardening expectations

The implementation is expected to keep browsing data on the device, to verify filter list updates before activation, to authenticate native messages against the published extension identifier, to bind privileged services as narrowly as the operating system allows, and to restore the user's previous DNS configuration on uninstall. Changes that expand the privilege of any component must document that expansion in the same change.
