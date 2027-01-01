# Support

This document is the public path for questions, defects, and other help with Adblock. A person should not have to guess where to write, and each kind of report has one place to go.

## Where to write

Defects, broken pages, and feature requests belong in the public issue tracker at https://github.com/ashf03/AdBlocker/issues. A useful defect report names the extension version, the Chromium version, the page or action that failed, and what you expected to happen. Please keep request logs, full browsing history, and other sensitive URLs out of a public issue.

Vulnerabilities belong in the private reporting form at https://github.com/ashf03/AdBlocker/security/advisories/new. The process, scope, and safe harbor rules are written in [SECURITY.md](SECURITY.md). Please keep suspected vulnerabilities out of public issues until a fix is available.

Conduct concerns belong in a private report to the maintainers, as described in [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). If a private conduct report is impossible, use the private security form and state that the matter is a conduct issue.

Contribution questions and proposed changes belong in [CONTRIBUTING.md](CONTRIBUTING.md). Larger design discussion can start as a public issue before a pull request arrives.

## What to include

A support request is easier to handle when it includes the Adblock version from the extensions page, whether protection was active, paused, allowlisted, or turned off, and the smallest set of steps that shows the problem. If a page is broken, `npm run diagnose` can write a local diagnostic report that omits browsing history. The optional request log can contain sensitive names and URLs, so keep that log on the machine unless you choose to inspect it yourself.

## What this project does not offer

Adblock does not operate an account system, a paid support desk, or a remote diagnostic service. Help stays in the public repository paths above, and the privacy commitments for the product remain in [PRIVACY.md](PRIVACY.md).
