# Privacy Policy — Acrylic — New Tab

**Last Updated:** December 30, 2026
**Extension Name:** Acrylic — New Tab
**Developer:** Shreyash Gupta
**Manifest Version:** 3

---

## 1. Data Collection Statement

Acrylic collects **zero** user data. Zero telemetry. Zero analytics. Zero tracking. Zero advertising. All data processing occurs 100% locally on your device. No user information is collected, transmitted, stored on external servers, or shared with any third party at any time and under any circumstances.

Specifically, Acrylic does **not** collect, process, or transmit:

- Personally identifiable information (name, email, address, phone number, government ID)
- Browsing history, navigation patterns, or page visit data
- Search queries entered in the integrated search bar
- Keystroke data, mouse movements, or interaction telemetry
- Device fingerprints, hardware identifiers, or IP addresses
- Geolocation data
- Financial or payment information
- Health information
- Authentication credentials
- User-generated content created within the extension (tasks, notes, Quick Links)
- Behavioral analytics, session recordings, or usage metrics

**No data leaves the user's browser. Acrylic does not operate any external servers, databases, APIs, or cloud infrastructure.**

---

## 2. Data Storage

All user-created data — including tasks, notes, Quick Links, saved tab groups, Pomodoro session records and 30-day history, uploaded wallpaper media, and personalization preferences — is stored **exclusively on the user's local device** using the browser's built-in storage APIs:

| Storage API | Data Stored | Scope |
|---|---|---|
| `chrome.storage.sync` | Lightweight preferences (theme selection, clock format, greeting name, search destination choice) and review-prompt dismissal status | Syncs across the user's browsers via their profile sync service. This is a native browser platform feature — no Acrylic server is involved. |
| `chrome.storage.local` | Application data (tasks, notes, Quick Links, tab groups, Pomodoro session counts and 30-day history), update-banner state, and local tab-open/active-day counters used solely to gate the optional review prompt | Remains exclusively on the user's local device. |
| `IndexedDB` (`acrylic-media`) | User-uploaded custom wallpaper images and video files (stored as local Blobs in the `videos` object store) | Remains exclusively on the user's local device. |

No external remote databases or server-side caching layers are used. Data portability for preferences and application data is provided through a user-initiated JSON Export/Import function accessible via the Preferences panel, which writes and reads files on the user's local filesystem only.

---

## 3. Network Requests

Acrylic makes **no unsolicited, autonomous, or background network requests**. All external communication is user-initiated and strictly limited to the following:

### 3.1 Favicon Retrieval
When a user adds a website to Quick Links, Acrylic retrieves the site's favicon image from:
- **Primary:** `https://t0.gstatic.com/faviconV2` (Google's public favicon service)
- **Fallback:** `https://icon.horse/icon/` (public favicon CDN)

Only the target website's domain name is transmitted in these requests. No user data, session identifiers, cookies, or authentication tokens are included.

### 3.2 Search Bar & AI Destination Icons
The integrated search bar displays small icons for the Google Web Search option and AI assistant destinations (ChatGPT, Gemini, Claude, Perplexity, Grok, DeepSeek). Most icons are bundled locally within the extension; Gemini and Claude icons are loaded from their public icon endpoints. No search queries or user data are transmitted during icon loading. Queries submitted under Web Search navigate directly to Google Search (`https://www.google.com/search`).

### 3.3 Custom Wallpapers
If a user provides a URL for a custom wallpaper image, Acrylic loads that image directly. No data is sent to any server — the image is simply rendered in the browser.

### 3.4 YouTube Video Wallpapers
If a user uses a YouTube video as a wallpaper, an embedded YouTube player (via `youtube-nocookie.com`) is loaded within a sandboxed iframe. This connection is governed by the [YouTube Terms of Service](https://www.youtube.com/t/terms) and the [Google Privacy Policy](https://policies.google.com/privacy). Acrylic does not transmit any additional data to YouTube beyond the embed request. YouTube host permissions are **optional** and only requested at runtime when the user configures a YouTube wallpaper.

### 3.5 Declarative Net Request (YouTube Referer)
If YouTube wallpaper functionality is enabled and the user grants the optional `declarativeNetRequestWithHostAccess` permission, Acrylic injects a `Referer` header on YouTube embed requests to enable playback. This is a browser-level network rule — no user data is transmitted.

### 3.6 Uninstall Feedback (Optional & Anonymous)
When you uninstall Acrylic, Chrome's standard `chrome.runtime.setUninstallURL` API may redirect your browser to an optional feedback form hosted by **[Tally.so](https://tally.so)**. Participation is entirely voluntary — closing the browser tab at any point constitutes opting out.

Key disclosures:
- The form does **not** collect personally identifiable information (PII) unless voluntarily entered in an open-text field.
- No data from the Acrylic extension itself (tasks, notes, preferences, browsing history) is transmitted to this form.
- Responses are used exclusively to understand why users uninstall and to improve the extension.
- Data collected via this form is governed by [Tally's Privacy Policy](https://tally.so/help/privacy-policy). Acrylic has no access to Tally's server infrastructure.
- This redirect is a one-time event triggered by the Chrome browser upon uninstall; no background process sends any data.

### 3.7 Typography (Google Fonts)
Dashboard typography (`Gloria Hallelujah`, `Poppins`, `Silkscreen`, and `Geist`) is loaded via standard stylesheet requests to Google Fonts (`fonts.googleapis.com` and `fonts.gstatic.com`). No extension user data, tasks, notes, or identifiers are transmitted by Acrylic in these requests. Font delivery is governed by the [Google Privacy Policy](https://policies.google.com/privacy).

---

## 4. Third-Party Services

Acrylic does **not** integrate with, load, or embed any third-party analytics, advertising, data-processing, or tracking services. Specifically:

- No analytics SDKs (Google Analytics, Mixpanel, Amplitude, Segment, PostHog, or equivalent)
- No advertising networks or ad-serving scripts
- No tracking pixels, web beacons, or conversion tags
- No A/B testing or experimentation platforms
- No crash reporting services (Sentry, Bugsnag, or equivalent)
- No customer data platforms (CDPs) or data management platforms (DMPs)
- No social media tracking widgets or share button scripts
- No third-party JavaScript CDNs (static typography stylesheets are loaded from Google Fonts as disclosed in Section 3.7)

---

## 5. Permission Justification

Acrylic requests only the minimum browser permissions strictly necessary for its local-only functionality. Each permission is justified below. **No permission is used to collect, read, transmit, or monitor user browsing activity or personal data.**

### 5.1 Static Permissions (Granted at Install)

| Permission | Functionality | Data Transmission |
|---|---|---|
| `storage` | Persists all user data (tasks, notes, preferences, Quick Links, Pomodoro stats) locally via `chrome.storage.sync` and `chrome.storage.local`. | **None.** All data remains on-device. `chrome.storage.sync` uses Chrome's native sync infrastructure — Acrylic has no access to or control over this transport layer. |
| `topSites` | Populates the bottom Quick Links row with the user's most-visited sites via `chrome.topSites.get()`. | **None.** The top sites list is provided by Chrome's local history database and never leaves the device. |
| `notifications` | Displays desktop notifications when a Pomodoro timer session (focus, short break, or long break) completes. | **None.** Notifications are rendered locally by the operating system. |
| `alarms` | Schedules Pomodoro timer intervals and daily statistic resets via `chrome.alarms.create()`. | **None.** Alarms execute locally within the browser's alarm scheduler. |
| `contextMenus` | Creates a "Save to Acrylic Notes" option in the browser's right-click context menu, allowing users to save selected text to their local notes. | **None.** The selected text is saved to `chrome.storage.local` on the user's device. |
| `offscreen` | Creates an offscreen document to play Pomodoro timer start and end chime sounds using the HTML5 Audio API while the New Tab page is not focused. | **None.** Audio files are bundled locally within the extension package. |
| `management` | Powers the Extensions panel in Quick Tools, allowing users to view and toggle their installed Chrome extensions via `chrome.management.getAll()` and `chrome.management.setEnabled()`. | **None.** Extension metadata is provided by Chrome's local extension registry and never leaves the device. |

### 5.2 Optional Permissions (Requested at Runtime)

These permissions are **not** granted at install. They are requested only when the user actively attempts to use the corresponding feature.

| Permission | Functionality | When Requested | Data Transmission |
|---|---|---|---|
| `tabs` | Powers the Tab Manager panel in Quick Tools, allowing users to view, switch to, close, save, and restore open browser tabs. | Requested the first time the user opens the Tab Manager panel. | **None.** Tab metadata (title, URL, favicon) is provided by Chrome's local tab registry and never leaves the device. |
| `declarativeNetRequestWithHostAccess` | Injects a `Referer` header on embedded YouTube video requests to enable wallpaper playback. | Requested when the user configures a YouTube video wallpaper. | **None.** This modifies a browser-level network header. No user data is transmitted. |

### 5.3 Optional Host Permissions

| Host Pattern | Functionality | Data Transmission |
|---|---|---|
| `https://youtube.com/*`, `https://www.youtube.com/*`, `https://youtube-nocookie.com/*`, `https://www.youtube-nocookie.com/*` | Required for the `declarativeNetRequest` rule that sets the `Referer` header on YouTube embed requests. | **None** beyond the YouTube embed request itself, which is governed by the [Google Privacy Policy](https://policies.google.com/privacy). |

### 5.4 Permissions NOT Requested

Acrylic does **not** request and will never request the following permissions:

- `<all_urls>` or broad host permissions
- `webRequest` or `webRequestBlocking`
- `history` or `bookmarks`
- `geolocation`
- `identity` or `identity.email`
- `cookies`
- `debugger`
- `desktopCapture` or `tabCapture`
- `webNavigation`
- `contentSettings`
- `privacy`

---

## 6. Chrome Web Store User Data Policy Compliance

The use of information received from Google APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.

Acrylic's compliance with the Limited Use requirements is as follows:

- **Transfer restriction:** Acrylic does not transfer any data obtained from Google APIs to any external server, third party, or remote endpoint.
- **Use restriction:** Data obtained from Google APIs (including `chrome.storage`, `chrome.tabs`, `chrome.topSites`, and `chrome.management`) is used solely to provide the user-facing functionality described in this policy.
- **Display restriction:** User data obtained from Google APIs is displayed only within the extension's New Tab interface and is never exposed to external services.
- **Human access restriction:** No Acrylic developer, contributor, or third party has access to user data stored by the extension, because no user data is transmitted to any server or infrastructure under any party's control.

---

## 7. Data Sharing

Acrylic does **not** share, sell, rent, license, trade, or disclose any user data to any third party, under any circumstances. There is no data to share because no data is collected or transmitted.

---

## 8. Data Export, Portability, and Deletion

Users maintain complete control over their data at all times:

- **Export:** All Acrylic data (preferences, tasks, notes, Quick Links, saved tab groups, Pomodoro statistics and history) can be exported as a JSON file at any time via the Preferences panel.
- **Import:** A previously exported JSON file can be imported to restore data on any Chrome installation.
- **Deletion:** Uninstalling the Acrylic extension removes all data stored in `chrome.storage.sync` and `chrome.storage.local`. Locally uploaded wallpaper media stored in the browser's IndexedDB (`acrylic-media`) is managed by the browser's origin storage cleanup upon uninstall, and can also be manually deleted at any time prior to uninstallation via the Preferences panel ("Remove media") or browser Developer Tools. No residual data remains on any external server, because no external server was ever used at any point during the extension's operation.

---

## 9. Children's Privacy

Acrylic does not knowingly collect any information from children under the age of 13 (or the applicable age of digital consent in the user's jurisdiction). Since Acrylic collects no data from any user of any age, this provision is satisfied by design.

---

## 10. Hosting Infrastructure Disclaimer

This privacy policy document is hosted on Cloudflare Pages ([`acrylicweb.pages.dev/privacy`](https://acrylicweb.pages.dev/privacy)). While Acrylic itself collects zero data, the hosting platform (Cloudflare, Inc.) may collect standard technical connection information — such as IP addresses, request metadata, and edge server logs — when you visit this page. This data processing is governed by the [Cloudflare Privacy Policy](https://www.cloudflare.com/privacypolicy/) and is entirely separate from and unrelated to the Acrylic extension's operation.

The Acrylic extension's data practices are limited exclusively to the behavior described in Sections 1 through 8 of this document. The hosting of this policy document does not imply any data collection by the Acrylic extension itself.

---

## 11. Changes to This Policy

If this privacy policy is updated, the "Last Updated" date at the top of this document will be revised. Since Acrylic collects no user data, future changes would only involve clarifying language, addressing new browser features, or documenting new optional permissions for future versions of the extension.

Users are encouraged to review this policy periodically. Continued use of the Acrylic extension after a policy update constitutes acceptance of the revised terms.

---

## 12. Contact

If you have questions, concerns, or requests regarding this privacy policy, please contact the developer:

- **GitHub Issues:** [github.com/ZeroTrace7/Acrylic_NewTab/issues](https://github.com/ZeroTrace7/Acrylic_NewTab/issues)
- **Developer:** Shreyash Gupta

---

**Acrylic — New Tab — Premium glassmorphism dashboard for your browser.**
**Zero telemetry. Zero accounts. Zero paywalls. 100% local.**
