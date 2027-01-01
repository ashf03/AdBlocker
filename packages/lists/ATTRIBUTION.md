# Filter list attribution

The Adblock software is licensed under the Apache License, Version 2.0. The public filter lists in the default catalog keep the licenses published by their authors. Those lists are not relicensed under Apache 2.0. Downloaded list text and the compiled rules derived from that text ship as separately licensed artifacts, and every compile writes an attribution document that names the authors, the source URL, the license, and the fetched version.

EasyList, EasyPrivacy, and EasyList Germany are dual licensed under the GNU General Public License version 3 or later and Creative Commons Attribution-ShareAlike 3.0 Unported or later. Attribution belongs to The EasyList authors at https://easylist.to/. IndianList and EasyList China use the same EasyList license grant. Liste FR is licensed under Creative Commons Attribution-ShareAlike 3.0. RU AdList is licensed under Creative Commons Attribution 3.0.

The uBlock Origin lists, including uBlock filters, Privacy, Badware risks, Unbreak, and Quick fixes, are licensed under the GNU General Public License version 3. Attribution belongs to the uBlock Origin uAssets contributors.

The Online Malicious URL Blocklist is dual licensed under Creative Commons Zero 1.0 Universal and the MIT License. It is built from URLhaus data published by abuse.ch, and use of that data also follows the abuse.ch terms of use. Attribution belongs to Ming Di Leom for the filter conversion and to abuse.ch for the URLhaus source data.

Peter Lowe's ad server list is omitted from the default catalog because its published license is not a standard redistribution grant that this project can ship beside Apache 2.0 software.

The catalog file at `packages/lists/catalog/default.json` records each list identifier, source URL, homepage, license, license URL, attribution, update cadence, category, and whether the list is enabled by default. The packaged extension ships the default enabled lists for advertising, privacy, malware, and compatibility. Regional lists stay in the catalog and remain off by default so that unused regional rules do not consume the Chromium declarativeNetRequest quota, and a source compile can include those lists when `var/subscriptions.json` enables them. Every list that is compiled into a release keeps its own authors, source URL, license, and fetched version in the attribution file that ships with that package.
