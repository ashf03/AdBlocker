# Store listing

This file holds the Chrome Web Store listing text, the screenshot set, the permission justifications, and the privacy disclosure for Adblock, and the privacy wording here follows [PRIVACY.md](../PRIVACY.md) so that a store reviewer and a person installing the extension read the same account of what the software does with data. The screenshots live in `screenshots` and were captured from the real popup, settings, request log, and element picker surfaces at the 1280 by 800 size the store listing asks for.

## Name and short description

The store name is Adblock, and the listing presents the extension as a Chromium tool that blocks advertising and tracking on the pages a person visits. The short description is "Blocks advertising, tracking, and leftover page clutter in Chromium with packaged lists and local controls."

## Detailed description

Adblock is a Chromium extension that blocks advertising and tracking while a person browses, and it does that work inside the browser with declarative network rules, cosmetic hiding of leftover advertising markup, and scriptlet injection on pages that remain protected. The store package already contains the compiled lists for that version, so an install can start protecting pages as soon as the extension is enabled, and the person does not need a separate helper program or a second installer beside the extension itself.

The toolbar popup is the place where protection is visible, and it shows whether filtering is active, paused, allowlisted, or turned off for the current page, along with the number of requests Chromium blocked or redirected on that tab. From the same popup a person can pause protection on one site, turn protection off for the whole browser, start an element picker when a leftover box is still on the page, or open the local request log when a page needs a closer look. Settings also live in that popup, so the allowlist, custom filters, packaged lists, compiled list report, and request log control stay together without opening a separate options page.

The default packaged lists cover advertising, privacy, malware, and compatibility through EasyList, EasyPrivacy, the uBlock Origin lists, and the Online Malicious URL Blocklist, and those lists stay in force until a later extension package is installed. Custom filters and picked hide rules are stored on the machine and take effect as soon as they are saved. The request log stays off until a person turns it on, it records only on that machine, and the log page offers a clear way to erase it.

Adblock is open source software licensed under the Apache License, Version 2.0, with copyright held by ash manvi. The filter lists keep the licenses published by their authors, and attribution for those lists ships with the package. Blocking decisions, pause state, allowlists, custom filters, blocked counts, and optional diagnostic logs are processed and stored on the user's machine, and the maintainers do not operate an account system or a telemetry service that receives that material.

## Screenshots

The first screenshot shows a sample article after the packaged cosmetic rules have hidden a common advertising block, while a leftover box remains on the page so a person can still see what the element picker is for.

![A sample article after packaged cosmetic rules hid a common advertising block](screenshots/01-protected-page.png)

The second screenshot shows the protection tab of the popup over that same page, with the blocked count for the tab, the current host, the pause control, the global protection control, the element picker, and the path into the request log.

![The Adblock protection popup over the sample article](screenshots/02-protection-popup.png)

The third screenshot shows the settings tab in the same popup, with the allowlist, a saved custom hide, and the rest of the local controls that stay on the machine.

![The Adblock settings tab with the allowlist and custom filters](screenshots/03-settings-popup.png)

The fourth screenshot shows the request log page after recording has been turned on, including a blocked advertising script and ordinary page requests, with the note that the log stays on the machine and a control to clear it.

![The local Adblock request log with a blocked advertising request](screenshots/04-request-log.png)

The fifth screenshot shows the element picker on the sample page, with the leftover box highlighted and the on page instruction to click an element or press Escape to cancel.

![The Adblock element picker highlighting a leftover box on the sample page](screenshots/05-element-picker.png)

## Single purpose

The single purpose of Adblock is to block advertising, tracking, and related nuisance or malicious requests in Chromium, and to hide leftover advertising markup on the pages a person visits. Every permission in the manifest serves that purpose by filtering requests, injecting cosmetic rules, storing the local settings those features need, reading the current tab when the popup is open, or recording requests for the optional local diagnostic log.

## Permission justifications

The `declarativeNetRequest` permission lets Chromium apply the packaged network rules and the filters a person saves, so matching advertising, tracking, and malicious requests can be blocked or redirected inside the browser without sending those request decisions to the maintainers.

The `storage` permission keeps protection state, pause and allowlist entries, custom filters, blocked counts, compiled list metadata, and the optional request log in browser storage on the machine, which is the local record the popup and the background worker need in order to remember a person's choices between visits.

The `scripting` permission lets the extension inject cosmetic styles and scriptlets at document start on pages that remain protected, and it also lets the popup start the element picker on the current http or https page after a person asks to hide a leftover element.

The `activeTab` permission lets the popup read the current tab so it can show the host name, report the blocked count for that tab, pause protection on that site, and start the element picker on the page the person is viewing when they open the extension.

The `webRequest` permission is used only for the optional local request log, and the background worker observes requests for that log after a person turns recording on from settings, after which the recorded names and URLs stay in local storage until they are cleared.

The host permission for all URLs is required because advertising, tracking, and malicious requests can appear on ordinary http and https pages across the sites a person visits, and the same broad access is needed for cosmetic injection and for the optional request log to see those requests when recording is enabled. The extension uses that access to filter and to keep local state, and it does not use it to upload browsing history, blocked URL samples, or page contents to the maintainers.

## Privacy disclosure

Adblock is a local protection tool, and its privacy posture is part of the product itself, because the software is designed so that a person can block advertising and tracking without creating a new record of their browsing in someone else's service. Request metadata used for blocking, cosmetic decisions, per site pause state, custom filters, allowlists, blocked counts, and optional diagnostic logs are processed and stored on the user's machine, the Chromium extension may keep this state in browser storage, and the extension is not designed to upload that material to the maintainers.

The product needs network access for a small set of operational reasons. A source compile fetches public filter lists from the publishers of those lists or from a mirror that this project documents in the release notes, and a store install already contains the compiled lists for that version. List updates download filter text and related metadata during a source compile or a later extension release, and that request reveals to the list host that someone fetched a public list, which is the same disclosure that occurs when any blocker updates EasyList or a similar subscription. The updater must not attach browsing history, blocked URL samples, or a stable advertising identifier to those requests.

The maintainers do not operate an account system, a telemetry pipeline, a crash reporter that includes page URLs, or a remote configuration service that can see which sites a person visits. The project does not sell data, does not share data with advertisers, and does not build profiles of users. If a future change ever needs a network service run by this project, that change must update PRIVACY.md before the service ships, and the default install must remain useful without it.

A user may enable a local request log to diagnose a broken page. That log can contain sensitive names and URLs, so it stays on the device, it is disabled by default, and the interface offers a clear way to erase it. Support requests should never ask a user to paste a full browsing log into a public issue.

The Chromium extension requests only the permissions required to filter requests, inject cosmetic rules, store local settings, and observe requests for the optional local request log, and the justifications above match that commitment. The project is a general purpose utility and is not directed at children, and it does not knowingly collect personal information from anyone, including children. If the privacy behavior of the product changes, PRIVACY.md will change in the same release, and the store disclosure must be updated to match that document.

For the Chrome Web Store privacy form, the listing should certify that the developer does not collect or receive user data from the extension, because browsing history, request logs, settings, and blocked counts stay on the device and are not sent to the maintainers. The extension still reads page requests and page markup locally in order to block advertising and tracking, and that local processing is the filtering work described in this disclosure. The privacy policy URL for the listing is https://github.com/ashf03/AdBlocker/blob/main/PRIVACY.md, and that public copy remains the binding description of what the software does with data.

## Store category and language

The listing can use the Productivity category, and the listing language is English, which matches the popup, the settings tab, the request log, and this disclosure. The homepage URL is https://github.com/ashf03/AdBlocker, and the support URL is https://github.com/ashf03/AdBlocker/blob/main/SUPPORT.md. The screenshots above are the five images prepared for the listing, and each one is a full bleed 1280 by 800 PNG with square corners and no extra padding around the captured surface.
