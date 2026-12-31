# Changelog

All notable changes to Adblock will be recorded in this file. The format follows a simple dated release history, and versions will use semantic versioning once the first public release is tagged.

## Unreleased

The repository now contains the open source foundation, including the Apache License, Version 2.0, with copyright held by ash manvi, community standards, security and privacy documents, and contribution guidance. The production layout is locked for the shared filter engine, Chromium extension, local DNS service, native messaging host, list tooling, tests, and release packaging. The data flow is defined from list download and verification through compilation, extension enforcement, DNS hostname enforcement, allowlists, and the user interface. Compilation now records Chromium Manifest V3 quotas and keeps higher value filters first, and the macOS installer boundary saves, switches, and restores DNS without leaving the machine unresolved. The filter engine now parses Adblock Plus and uBlock Origin network, cosmetic, and scriptlet filters, compiles stable declarativeNetRequest rules with redirect resources, extracts wildcard, exception, hosts, and CNAME hostnames, records list versions and quota pressure, and covers those paths with tests that use public list fragments.
