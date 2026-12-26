# 🚀 Multi-Store Pre-Launch & SEO Checklist for Acrylic

To ensure **Acrylic** reaches the maximum number of users globally and optimizes for both the Chrome Web Store, Mozilla Add-ons, and Microsoft Edge Add-ons native search and modern AI search engines, you must execute a strict, multi-layered SEO and GEO (Generative Engine Optimization) strategy. 

---

## ✅ COMPLETED TASKS

### Store SEO — Text Assets
*   **Title:** Executive decision — kept as `"Acrylic - New Tab"`. Front-loaded brand with primary keyword ("New Tab") for CWS TF-IDF indexing.
*   **Summary (132-char):** Manifest `description` updated to: `"Premium glassmorphism New Tab. Tasks, Pomodoro timer, notes, and 8 themes built in. Sub-100ms load. Free forever. Zero tracking."` (128 chars). Optimized for entity density ("Pomodoro timer" > "Pomodoro", "8 themes" > "custom themes", "Sub-100ms" > "Fast").
*   **Long Description:** Semantic long description aligned with implemented `v1.3.2` features: Google Search + 6 AI destinations (Gemini, ChatGPT, Claude, Perplexity, Grok, DeepSeek), Task Manager, Pomodoro Timer (start/end chimes), Quick Notes + right-click web clipper, Tab Manager, Extensions Panel, 8 themes, local/URL/YouTube wallpapers, and per-permission justification block. Saved to `store/cws_long_description.txt`. Copy-paste into the Developer Dashboard at submission time.

### Compliance & Legal
*   **Privacy Policy:** NLP-optimized privacy policy at `PRIVACY_POLICY.md`. Contains 12-category explicit data denial list, per-permission justification table with "Data Transmission" column (7 static + 2 optional + host permissions), Google-mandated Limited Use compliance string (§6), and GitHub Pages hosting infrastructure disclaimer (§10). Synchronized 1:1 against `manifest.json`.
*   **GNU General Public License v3 (GPL-3):** The repository is licensed under GPL-3.
*   **Manifest V3 Compliance:** Extension is natively MV3 — `"manifest_version": 3` confirmed.

### Code Cleanup
*   **Uninstall URL:** Removed placeholder `example.com` uninstall URL from `background.js`. Comment left for v1.1 feedback form.
*   **"Preferances" Typo:** Fixed in all 4 locations — `newtab.html` (aria-label), `newtab.js` (comment), `readfirst.md` (2 instances).
*   **Rate Us Link:** Updated dead `#` link in `settings/settings.js` to CWS review URL template with the real extension ID (`cfoafjghblbnolmmkglboeddfpohjihi`).
*   **Debug Code:** `debugStylesheetBinding()` identified in `newtab.js` — flagged for removal (non-critical, only fires if CSS fails to load).

### Package Cleanliness
*   **`.gitignore` updated** to exclude: `*.diff` (5 dev diffs), `Launching.md`, `AGENTS.md`, `fetch-icons.js`, `icon-paths.json`, `.tmp_ui_before/`, `store/`.
*   **`store/` directory** created for CWS submission reference materials — gitignored so it never ships in the extension package.

### Launch Preparation
*   **Featured Badge Pitch:** Self-nomination narrative drafted and saved to `store/featured_badge_pitch.txt`. Highlights MV3 cold-start solution, zero-paywall architecture, sub-100ms load, and GPL-3 license.

### Tier 1 Geo-Optimization (v1.0)
*   **Declarative Locale & Bidi:** Created `_locales/en/messages.json` (empty `{}` stub) and added `"default_locale": "en"` to `manifest.json`. HTML now uses `lang="__MSG_@@ui_locale__" dir="__MSG_@@bidi_dir__"` — Chrome injects the user's locale and text direction *before HTML parsing*, enabling correct screen reader pronunciation, browser auto-translation, and the `[dir="rtl"]` CSS selectors for Arabic/Hebrew. Zero runtime JS needed.
*   **Locale-Aware Dates:** Stripped all 6 hardcoded `'en-US'` locale strings from `clock.js`, `utils.js`, `newtab.js` (Zen Mode), and `notes.js`. Replaced with `undefined` so the browser renders dates in the user's native format (e.g., "2026年4月19日" for Japanese, "Sonntag, 19. April" for German).
*   **Locale-Aware Greetings:** Replaced hardcoded English `Good morning/afternoon/evening` in `utils.js` with a 10-language `GREETINGS` lookup table using `navigator.language` (en, es, fr, de, pt, ja, zh, ko, ar, hi).
*   **CSS Logical Properties:** Replaced all `margin-left` → `margin-inline-start` and `text-align: left` → `text-align: start` across `newtab.css`, `components.css`, and `quicktools.css` (6 locations). RTL layouts now auto-flip correctly.
*   **RTL Shadow Inversion:** Added `--shadow-x-sm` / `--shadow-x-lg` CSS variables to `:root` and a `[dir="rtl"]` block that inverts them. Glassmorphism light-source direction stays consistent in Arabic/Hebrew.
*   **Zen Mode Date Fix:** Removed `.toUpperCase()` from Zen Mode date — uppercasing breaks non-Latin scripts (Japanese, Arabic, Chinese).

### Permission Optimization (CWS Conversion Rate)
*   **`tabs` → Optional:** Moved from static `permissions` to `optional_permissions`. Created `modules/permissions.js` with `hasTabsPermission()` / `requestTabsPermission()` helpers. Added glassmorphism permission-gate UI to `panels/tabs.js` — renders a lock icon + "Grant Permission" button when user first opens Tab Manager. Background service worker (`background.js`) `GET_TABS` and `CREATE_TAB` handlers wrapped in `chrome.permissions.contains()` guard. Eliminates the "Read your browsing history" install warning.

### Final Permission State
Static permissions:
```
storage, topSites, notifications, alarms, contextMenus, offscreen, management
```
Optional permissions (requested at runtime):
```
tabs, declarativeNetRequestWithHostAccess
```
*   ⚠️ `management` triggers a "Manage your apps, extensions, and themes" warning — consider moving to `optional_permissions` in v1.1 (same pattern as `tabs`)

### Cross-Browser Publishing (✅ LIVE)
*   **Chrome Web Store:** Live and available as of June 30, 2026 (v1.1.2). Extension ID: `cfoafjghblbnolmmkglboeddfpohjihi`
*   **Firefox Add-ons (AMO):** Live as of v1.1.3. Reuses same MV3 codebase with zero modifications. Privacy-conscious user base aligns perfectly with zero-telemetry architecture.
*   **Microsoft Edge Add-ons Store:** Live as of v1.1.3. Same MV3 codebase, significantly less competition than CWS.
*   **Brave Browser:** Natively compatible (uses Chromium engine). Users can install directly from Chrome Web Store.

---

## 📦 PACKAGING & BUILD PROCEDURES

### Active Release Scope
> **🔴 Chrome-First Scope Active:** Acrylic `v1.3.2` (and upcoming `v2` development) is tested and packaged Chrome-first. Firefox remains synchronized via `manifest_firefox.json` at `1.3.2`, while Firefox Add-ons (AMO) packaging is executed on explicit request only.

### Dual-Manifest Differences
Acrylic ships two extension packages from the same codebase:
- **Chrome / Edge / Brave (CWS / Edge Add-ons):** Uses `manifest.json` (active default).
- **Firefox (AMO):** Uses `manifest_firefox.json` (renamed to `manifest.json` inside the archive).

| Property | `manifest.json` (Chrome) | `manifest_firefox.json` (Firefox) |
|---|---|---|
| Background | `"service_worker": "background.js"` | `"scripts": ["background.js"]` |
| `offscreen` permission | ✅ Present | ❌ Not supported by Firefox MV3 |
| `tabs` permission | `optional_permissions` | Static `permissions` |
| `declarativeNetRequestWithHostAccess` | Optional | ❌ Not present |
| YouTube host permissions | `optional_host_permissions` | ❌ Not present |
| Gecko extension ID | `acrylic@shreyash.gupta` | `acrylic-newtab@shreyashgupta.dev` |
| Gecko `strict_min_version` | `109.0` | `142.0` |

### 1. Canonical Packaging (`tar.exe` — Forward-Slash Strictness)

Use Windows native `tar.exe` from the `Acrylic` repository root so archive entries always use forward slashes (`/`) and never leave ZIPs inside the repository:

```powershell
tar.exe -a -c -f "D:\Acrylic Versions\Acrylic_v1.3.2_release_candidate.zip" manifest.json newtab.html newtab.js newtab.css background.js offscreen.html offscreen.js icon-paths.json LICENSE PRIVACY_POLICY.md _locales css icons modules onboarding panels settings sounds
```

> Never use PowerShell `Compress-Archive` for extension release ZIPs.

### 2. PowerShell Script — Build Chrome ZIP (Alternative)

```powershell
$source = "c:\Users\shrey\IdeaProjects\Acrylic\Acrylic"
$dest   = "D:\Acrylic Versions\Acrylic_vX.X.X.zip"

if (Test-Path $dest) { Remove-Item $dest -Force }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($dest, [System.IO.Compression.ZipArchiveMode]::Create)

$includes = @("_locales","css","icons","modules","onboarding","panels","settings","sounds",
              "background.js","newtab.css","newtab.html","newtab.js","manifest.json",
              "offscreen.html","offscreen.js","icon-paths.json","LICENSE","PRIVACY_POLICY.md")

foreach ($item in $includes) {
  $full = Join-Path $source $item
  if (Test-Path $full -PathType Container) {
    Get-ChildItem $full -Recurse -File | ForEach-Object {
      $entry = $_.FullName.Substring($source.Length + 1).Replace('\','/')
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$_.FullName,$entry,[System.IO.Compression.CompressionLevel]::Optimal)|Out-Null
    }
  } else {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$full,$item,[System.IO.Compression.CompressionLevel]::Optimal)|Out-Null
  }
}

$zip.Dispose()
Write-Host "Chrome zip: $([math]::Round((Get-Item $dest).Length/1KB,1)) KB"
```

### 3. PowerShell Script — Build Firefox ZIP (On-Request Only)

```powershell
$source = "c:\Users\shrey\IdeaProjects\Acrylic\Acrylic"
$dest   = "D:\Acrylic Versions\acrylic-firefox-vX.X.X.zip"

if (Test-Path $dest) { Remove-Item $dest -Force }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($dest, [System.IO.Compression.ZipArchiveMode]::Create)

$includes = @("_locales","css","icons","modules","onboarding","panels","settings","sounds",
              "background.js","newtab.css","newtab.html","newtab.js",
              "offscreen.html","offscreen.js","icon-paths.json","LICENSE","PRIVACY_POLICY.md")

foreach ($item in $includes) {
  $full = Join-Path $source $item
  if (Test-Path $full -PathType Container) {
    Get-ChildItem $full -Recurse -File | ForEach-Object {
      $entry = $_.FullName.Substring($source.Length + 1).Replace('\', '/')
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $entry,
        [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
  } else {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $full, $item,
      [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
}

# MANDATORY: Include manifest_firefox.json AS manifest.json
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
  $zip, "$source\manifest_firefox.json", "manifest.json",
  [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null

$zip.Dispose()
Write-Host "Firefox zip: $([math]::Round((Get-Item $dest).Length/1KB,1)) KB"
```

### 4. ZIP Validation & Strict Size Limits

| Package | Expected Size | Max Limit |
|---|---|---|
| Chrome ZIP | ~330–375 KB | < 500 KB |
| Firefox ZIP | ~330–375 KB | < 500 KB |

If either ZIP exceeds **500 KB**, it almost certainly contains development-only directories (`archive/`, `docs/`, `src/`, `tests/`, `scripts/`, or promo `assets/`) and must be rebuilt.

**Mandatory Post-Build Verification:**
1. Run `npm test` and `node --check` on all shipped `.js` files.
2. Verify `manifest.json` inside the archive matches the target version (`1.3.2`), uses `__MSG_` placeholders, and contains no `"search"` permission.
3. Verify `icon-paths.json` is at the archive root with all 50 Quick Links keys.
4. For Firefox ZIPs, verify `manifest.json` inside the archive contains `"scripts": ["background.js"]` (NOT `service_worker`) and gecko ID `acrylic-newtab@shreyashgupta.dev`.
5. Paths inside the archive use forward slashes (`/`), not backslashes (`\`).
6. Total archive size is strictly under 500 KB.

---

## 📋 RELEASE VERSION & STORE SYNCHRONIZATION CHECKLIST

Before packaging a release ZIP for submission:

1. **Bump Version:** Update `version` in `manifest.json`, `manifest_firefox.json`, and `package.json` simultaneously.
2. **Update `docs/CHANGELOG.md`:** Prepend a new `## vX.X.X — YYYY-MM-DD` entry following Keep-a-Changelog conventions (`### Improvements`, `### Bug Fixes`, `### Data Integrity`, `### Privacy and Security`, `### Maintenance`).
3. **Update In-App Release Notes:** Update `RELEASE_NOTES` in `modules/release-notes.js` (shared by `modules/update-banner.js` and `modules/whats-new.js`). Write strictly for everyday end users — NEVER include developer jargon (`release banner`, `viewport fit`, `DOM`, `CSS`) or mention internal growth/prompt mechanics (`rating prompt`, `review prompt`, `zero-nag`, `organic`); keep technical details strictly inside `docs/CHANGELOG.md`.
4. **Update `README.md`:** Update version badge, TOC, and "What's New" section, ensuring no unimplemented features are advertised.
5. **Update `PRIVACY_POLICY.md`:** Bump the "Last Updated" date and verify all storage, network, and permission disclosures match code.
6. **Update Store Listings:** Verify `store/cws_long_description.txt` and `docs/LAUNCH_ASSETS.md` match implemented features and permissions.
7. **Run Verification:** Run `npm test`, `node --check`, mojibake scan, and manifest/asset checks.
8. **Verify Package Inclusions:** Ensure runtime folders (`_locales`, `css`, `icons`, `modules`, `onboarding`, `panels`, `settings`, `sounds`) and root files (`background.js`, `newtab.css`, `newtab.html`, `newtab.js`, `manifest.json`, `offscreen.html`, `offscreen.js`, `icon-paths.json`, `LICENSE`, `PRIVACY_POLICY.md`) are present.
9. **Verify Package Exclusions:** Ensure `archive/`, `docs/`, `tests/`, `scripts/`, `assets/`, `store/`, `wallpapers/`, `manifest_firefox.json` (in Chrome ZIP), and `.git/` are excluded.
10. **Verify ZIP Size:** Ensure final ZIP in `D:\Acrylic Versions\` is strictly under 500 KB and uses forward slashes (`/`).
11. **Git Commit & Push Synchronization (when ready to publish):** Follow mandatory rule in `.agents/AGENTS.md` §17 (commit + push + verify local HEAD matches `origin/main`).

---

## ⏳ REMAINING TASKS — BEFORE CWS SUBMISSION

These must be done before you click "Publish" in the Developer Dashboard. **All items are non-code — visual assets and Dashboard configuration only.**

### 1. Host the Privacy Policy at a Public URL
The `PRIVACY_POLICY.md` file exists but Google requires a **live, publicly accessible URL** in the Developer Dashboard.
*   **Recommended:** Purchase a custom domain (`acrylictab.com`), map to GitHub Pages, host at `https://acrylictab.com/PRIVACY_POLICY`
*   **Quick alternative:** Use the raw GitHub URL: `https://raw.githubusercontent.com/ZeroTrace7/Acrylic_NewTab/main/PRIVACY_POLICY.md`
*   Paste the chosen URL into the CWS Developer Dashboard under "Privacy practices" → "Privacy Policy URL"

### 2. Design Visual Assets (Figma)
These are uploaded directly to the Developer Dashboard — not part of the codebase.

*   **Store Icon (128x128):** Updated to **`L01 · Twilight Moonstone`** at `icons/icon128.png` ✅ — `96×96` safe zone with `16px` transparent padding, verified clean at `16×16` downscale across dark & light UI (mirrored in `assets/icons/` and `../build_staging/icons/`)
*   **Full Ultra-HD Brand Pack (`store/brand-icons/L01_Twilight_Moonstone/`):** Complete `L01` export set rendered from `2048px` master down to `16px`, `icon128.png` (CWS), `icon240_ph_thumbnail.png` (Product Hunt), `icon180_apple_touch.png`, and multi-res `favicon.ico`
*   **Screenshots (1280×800) — 5 required, full-bleed, zero padding:**
    1.  **Hero Shot:** Full dashboard on `carbon` or `deep-blue` theme — clock, greeting, search bar, sidebar dock, bottom row. Annotation: "Premium Glassmorphism Dashboard" (40px Geist)
    2.  **Productivity Suite:** Quick Tools panel open showing Tasks with scribble-strike completion. Annotation: "Built-In Productivity Suite"
    3.  **Quick Links Dock:** Sidebar dock + Manage panel with 50-app preset library visible. Annotation: "50 App Presets · Drag to Reorder"
    4.  **Pomodoro Focus:** Timer panel active mid-session with circular progress ring, countdown, and daily session counter visible. Annotation: "Integrated Pomodoro Timer"
    5.  **Theme Showcase:** 2×4 grid composite of all 8 themes, or `aurora` theme with search bar. Annotation: "8 Premium Themes"
*   **Small Promo Tile (440×280):** Aurora/Synthwave gradient, "Acrylic" in Geist 48px, subtitle 22px. No UI mockups — too small.
*   **Marquee Image (1400×560):** Center safe zone = **980×336 px**. Dead zones: top 56px (breadcrumbs), bottom 112px (install button), left/right 210px (bleed). Place logotype + hero mockup in center safe zone only.

### 3. Paste Long Description into Developer Dashboard
*   Open `store/cws_long_description.txt` and copy-paste the full text into the "Detailed description" field
*   In the "Privacy practices" tab, **uncheck all data collection boxes** — Acrylic collects none
*   Check the **"Limited Use requirements"** certification checkbox

### 4. Localized Store Listings (Dashboard Only — No Code)
Paste these translated short descriptions into the CWS Developer Dashboard language tabs:

*   🇩🇪 **German:** `Glassmorphismus-Startseite für neue Tabs. Produktiv mit Aufgaben, Pomodoro, Notizen und Themes. Schnell, kostenlos, ohne Tracking.`
*   🇯🇵 **Japanese:** `美しいグラスモーフィズムの新しいタブ。タスク管理、ポモドーロ、メモ、カスタムテーマで生産性アップ。高速・無料・トラッキングゼロ。`
*   🇪🇸 **Spanish:** `Página de nueva pestaña con glassmorphism premium. Tareas, Pomodoro, notas y temas personalizados. Rápida, gratuita y sin rastreo.`

---

## ⏳ REMAINING TASKS — IMMEDIATELY AFTER CWS APPROVAL

### 5. Swap the Extension ID Placeholder (✅ COMPLETED)
After CWS assigns your extension ID:
*   **Done:** Replaced `EXTENSION_ID_HERE` with the real extension ID (`cfoafjghblbnolmmkglboeddfpohjihi`) in `settings/settings.js`. The "Rate Acrylic" button now opens the actual CWS review page.
*   Pushed hotfix update to `main`.

### 6. Add Uninstall Feedback Form (✅ COMPLETED — v1.1.3)
*   ~~Create a Google Form or Typeform asking why users are uninstalling~~
*   **Implemented:** `chrome.runtime.setUninstallURL('https://tally.so/r/Gx4WRz')` live in `background.js`
*   **Approach:** Tally.so hosted form — zero local files, zero hosting cost, zero maintenance. Responses visible instantly in the Tally dashboard. Fully disclosed in `PRIVACY_POLICY.md §3.6`.

---

## ⏳ REMAINING TASKS — LAUNCH DAY VELOCITY (Day 0)

The CWS algorithm heavily rewards "Install Velocity" — the rate of installs in the first 48 hours.

1.  **Do not share the link publicly until fully approved and live.**
2.  **Launch Day Blast:** Post the Web Store link simultaneously to:
    *   Reddit: `r/chrome_extensions`, `r/productivity`, `r/browsers`
    *   Product Hunt (coordinate launch at 12:01 AM PST for maximum 24-hour window)
    *   Twitter/X
3.  **Review Seeding:** Have beta testers install and leave detailed 5-star reviews specifying *why* they like it. Early positive reviews push Acrylic up the organic search ladder.
4.  **Reply to every comment** on Product Hunt within 15 minutes — high reply velocity is an algorithmic signal.
5.  **Performance Comparison Video:** Record a 15-second split-screen video showing Acrylic's instant load vs. a legacy competitor (use Chrome DevTools Performance tab). Post as a short-form video on Twitter/X, Reddit, and YouTube Shorts. Visual proof of sub-100ms load time is inherently viral.
6.  **SRM University Outreach:** Pitch Acrylic to local hackathon groups (Hack4Good, Tensor'26, Beyond Hack) and CS cohorts at SRM as the ultimate distraction-free student dashboard. Target GDSC SRM and GitHub Community SRM Discord servers for beta testing and early reviews.

---

## ⏳ REMAINING TASKS — POST-LAUNCH (Weeks 1-4)

### 7. Self-Nominate for the "Featured" Badge
The pitch is ready at `store/featured_badge_pitch.txt`.
*   **When:** After accumulating 10+ reviews and establishing consistent daily active users
*   **Where:** Chrome Web Store **One Stop Support** page → "I want to nominate my extension for a Featured badge and be eligible for merchandising"
*   **Prerequisites:** Privacy policy ✅, English support ✅, zero violations, no paywall ✅, Marquee image (1400x560) required
*   **Note:** You can only self-nominate once every 6 months — make sure the listing is flawless before submitting

### 8. Identity Verification (Established Publisher Badge)
*   Purchase custom domain (`acrylictab.com`), map to GitHub Pages, verify in Google Search Console
*   Register as "Official URL" in CWS Developer Dashboard → Account → Publisher information
*   Submit government-issued photo ID (Aadhaar/PAN/Passport) + proof of address
*   The "Established Publisher" checkmark is granted algorithmically after verification + several months of clean track record

### 9. Software Directory Listings
Create profiles on high-domain-authority directories for backlinks and AI citation:
*   **AlternativeTo** — List as alternative to Momentum, Tabliss, Bonjourr
*   **Product Hunt** — Maintain the launched product page
*   **BetaList / DevHunt** — Secondary discovery channels

### 10. Store Listing Localization (Global SEO)
The CWS does *not* auto-translate your SEO data.
*   In the Developer Dashboard, select different languages in the "Store Listing" tab
*   Use LLMs to translate the Title, Summary, and Long Description for top locales
*   Priority languages: Spanish, French, German, Portuguese, Japanese, Hindi
*   This is zero-code work — purely in the CWS dashboard

---

## 📋 POST-LAUNCH ROADMAP — v2.0+ (Code Changes Deferred)

All items below require code changes and are explicitly deferred to post-launch. They do not block the v1.0 CWS submission.

### 11. Deep In-Extension Localization (v2.1)
*   Scaffold `_locales/` directory with `chrome.i18n` API integration
*   Target: English, Spanish, German, Portuguese, Hindi, Japanese
*   Add RTL support for Arabic/Hebrew via `__MSG_@@bidi_dir__` CSS tags
*   Handle CSS text expansion for languages like German
*   *Deferred per `Improvements.md` — launch English-only first*

### 12. Generative Engine Optimization (GEO)
Once a landing page/website exists:
*   Do not block AI crawlers (`GPTBot`, `ClaudeBot`, `PerplexityBot`) in `robots.txt`
*   Implement `SoftwareApplication` and `FAQPage` JSON-LD schema markup
*   Add an `llms.txt` file to the website root for AI model consumption
*   Use question-based headers (e.g., "What features does Acrylic include?") for LLM pattern-matching

### 13. In-App Virality — "Share Your Setup" (v2.5)
*   Build a "Take a Snapshot" button using HTML Canvas
*   Export branded screenshots with "Made with Acrylic ✦" watermark
*   Users share on Pinterest, TikTok, Twitter, Reddit (`r/desktops`)
*   *Deferred per `Improvements.md` — significant engineering effort*

### 14. Programmatic SEO Landing Pages
Build a website with dedicated competitor comparison pages:
*   `/momentum-dash-alternative`
*   `/tabliss-alternative`
*   `/bonjourr-alternative`
*   Direct, honest breakdowns of why Acrylic's architecture is superior

### 15. The Open-Source "Trust" Funnel
*   Host codebase publicly on GitHub (already in progress)
*   Captures searches for "open source new tab extension github"
*   Developers trust readable code — this lowers the install barrier dramatically

---

## 📦 ARCHIVED CONCEPTS — v3.0+ (Do Not Implement Pre-Launch)

The following ideas were evaluated during the v1.0 launch planning cycle and **explicitly deferred** because they conflict with the current privacy-first architecture or are premature for an unvalidated product. They are preserved here for future reference only.

> ⚠️ **CODEBASE LOCK:** The Acrylic v1.0 codebase is officially locked for Chrome, Edge, and Firefox Web Store submissions as of April 19, 2026. No further JS/CSS feature additions will be made until v1.0 is live and validated with real users. Only bug fixes and store compliance adjustments are permitted.

### A. Referral Tracking & Gated Themes
*   **Concept:** Unlock exclusive themes (e.g., "Jet Black Matte", "Neon Synthwave") when a user successfully refers 3+ peers to install Acrylic. Use a lightweight referral tracking mechanism (e.g., GrowSurf) to count installs.
*   **Why Deferred:** Referral tracking **requires an external server** to correlate referrer → referee install events. This directly violates:
    *   `.agents/AGENTS.md` §2 — "No unauthorized external requests"
    *   `PRIVACY_POLICY.md` — "Acrylic does not collect, transmit, or sell any user data. Period."
    *   `store/cws_long_description.txt` — "No accounts. No cloud sync. No analytics. No tracking."
    *   `store/featured_badge_pitch.txt` — "Features that leading competitors charge $40/year for are included free — permanently."
*   **Revisit Condition:** Only if Acrylic pivots to a cloud-sync model in v3.0+ and the privacy policy is formally rewritten. Requires new user consent flows and a CMP (Consent Management Platform).

### B. Paid Acquisition — Google Ads Competitor Conquesting
*   **Concept:** Bid on competitor-adjacent search terms (e.g., "Momentum alternative", "Tabliss with task manager") to capture high-intent users actively seeking alternatives.
*   **Why Deferred:** Premature and expensive for v1.0. Competitor conquesting incurs high CPCs due to low initial relevancy scores. The indie/privacy brand positioning is better served by organic community-driven growth (Reddit, Product Hunt) in the first 6 months.
*   **Revisit Condition:** Only after organic growth plateaus (6+ months post-launch) and there is a validated conversion funnel (landing page + comparison matrix + CWS listing) to route paid traffic through. Sending ads to a generic CWS listing wastes budget.

### C. Non-Financial Viral Loop Mechanics
*   **Concept:** Award cosmetic rewards (expanded SVG library, custom wallpaper packs) for social sharing or community contributions (e.g., submitting a theme, filing a bug report).
*   **Why Deferred:** Requires a tracking mechanism to verify actions occurred. Even "privacy-respecting" implementations introduce state that must be stored and validated, adding architectural complexity for unproven user behavior.
*   **Revisit Condition:** After v2.5 "Share Your Setup" (Canvas snapshot export) ships. If users are organically sharing screenshots, a reward layer can be added on top without needing external tracking — verification can be local (e.g., "you used the share button 3 times" stored in `chrome.storage.local`).
