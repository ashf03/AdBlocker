# Contributing

Thank you for helping build Adblock. This project is intended for production use, so contributions are expected to be complete, tested, and consistent with the privacy and security documents, including the hard edges that a sketch would leave unfinished.

## Before you start

Please read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SECURITY.md](SECURITY.md), and [PRIVACY.md](PRIVACY.md). By submitting a contribution you agree that it is licensed under the Apache License, Version 2.0, and that you have the right to submit it. If your change includes third party filter lists or other third party material, identify the source and the license in the same change so that the release notes can stay accurate.

## How to propose a change

Open an issue at https://github.com/ashf03/AdBlocker/issues when the work is large enough that design discussion will save wasted implementation, and describe the user visible behavior, the components involved, and any permission or privilege change. A focused fix may arrive as a pull request directly, and each change should stay reviewable, explain why it exists, and include tests when it touches parsing, compilation, matching, or update verification.

## Development standards

Match the locked layout in `packages`, `apps`, `tools`, `tests`, and `packaging`, and do not add a telemetry endpoint, a remote browsing log, or a new privileged listener without updating the privacy document. Filter engine changes need fixtures that show both accepted rules and rejected rules, and extension changes need a note on Manifest V3 permission impact.

## Review

Maintainers review for correctness, security, privacy, license compatibility, and whether the change leaves the product in a shippable state. A contribution may be declined when it expands scope without a clear user benefit, when it weakens blocking integrity, or when it cannot be maintained. Please keep review discussion technical and respectful, and assume that a request for tests or documentation is part of keeping the project reliable.

## Reporting problems

Open a public issue at https://github.com/ashf03/AdBlocker/issues for defects and feature requests, report vulnerabilities privately through [SECURITY.md](SECURITY.md), and use [SUPPORT.md](SUPPORT.md) when you need the full set of contribution, security, and support paths.
