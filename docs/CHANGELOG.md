# Changelog

All notable changes to **Acrylic — New Tab** are documented in this file.

This changelog is the **permanent source of truth** for version history. For every Chrome Web Store release, a new section is prepended here. Older versions are never removed.

Format follows [Keep a Changelog](https://keepachangelog.com/).

---

## v1.3.3 — 2026-12-18

*Focus: Refined release notification design, responsive viewport collision fixes, and a zero-nag organic review prompt.*

### Improvements
- **Polished Release Notification (`modules/update-banner.js`, `modules/release-notes.js`)** — Simplified header hierarchy (`Acrylic 1.3.3`), replaced emoji chips with monochrome SVG icons and hairline-separated rows, and refined entrance (`460ms`) and upward exit (`220ms`) transitions while preserving glassmorphism and `bg-bright` contrast.
- **Desktop & Mobile Collision Avoidance (`modules/update-banner.js`)** — Tightened vertical rhythm, clamped mobile feature descriptions to 1 line, constrained desktop width (`>= 320px`) between `#left-dock` and `#clock-zone`, and added a mobile bottom safe-area fallback so notifications clear `#left-dock` and `#greeting-text` across `1280×800`, `768×1024`, and `390×844`.
- **Multi-Signal Organic Review Prompt (`modules/review-prompt.js`, `settings/settings.js`)** — Added a calm `"Enjoying Acrylic?"` card positioned bottom-right above Settings (`#bottom-right-controls`), triggered by real engagement (`>= 12` New Tab opens and `>= 2` distinct active days across task completion, theme/wallpaper personalization, Quick Links customization, Pomodoro completion, or `>= 30s` Zen Mode, queuing cleanly until open panels/Settings close) or passive loyalist usage (`>= 25` opens, `>= 5` active days), with permanent cross-device dismissal/rating sync via `chrome.storage.sync` (including Settings' static `Rate Acrylic` card), 48h update-banner cooldown, Pomodoro suppression, Zen Mode fading (`#review-prompt-mount`), and Chrome/Edge/Firefox store routing.

---

## v1.3.2 — 2026-12-08

*Focus: Improved release notification & What's New experience, Pomodoro history persistence, Notes clipper & restore UX reliability, and release hygiene.*

> **Release Context:** `v1.3.2` is the first Chrome Web Store release following `v1.2.4` and bundles the unpublished `v1.2.5` reliability fixes alongside the subsequent `v1.3.2` improvements below.

### Improvements
- **Redesigned Release Notification & Reliable Update Detection (`v1.3.2`)** — Rebuilt `modules/update-banner.js` as a `420px` rectangular glass notification positioned clear of dashboard widgets across desktop (`1280×800`, `1366×768`) and mobile (`390×844`, `375×812`) viewports, featuring smooth entrance (`500ms`) and exit (`300ms`) transitions (`cubic-bezier(0.22, 1, 0.36, 1)`), duplicate-click locking during exit, immediate `acrylicUpdateReady` persistence in `background.js` (`chrome.runtime.onInstalled`), `acrylicUpdateDismissedVersion` tracking via `Store.setMany()`, `Store.onChange` multi-tab dismissal synchronization, non-destructive missing-notes preservation, `#update-banner-mount` Zen Mode coordination (`css/zen.css`), ARIA live announcements, and `prefers-reduced-motion: reduce` non-blocking visibility and immediate removal.
- **Centralized Release Notes & Polished What's New Modal** — Consolidated versioned release notes into `modules/release-notes.js` and shared `openWhatsNew()` in `modules/whats-new.js` (connected to both the update notification's `What's New →` action and `settings/settings.js`), refining `.whats-new-overlay` and `.whats-new-box` opacity/scale transitions (`css/components.css`), scoped `Escape` dismissal, and focus restoration.
- **Glassmorphic Backup Restore Confirmation** — Replaced the native browser `confirm()` dialog during backup import with a custom glassmorphic `glassConfirm()` modal featuring keyboard focus, backdrop click cancel, and scoped `Escape` handling (`settings/settings.js`).
- **Chrome & Firefox Manifest / Locale Normalization** — Synchronized `manifest.json` and `manifest_firefox.json` at `1.3.2` using `__MSG_extName__` and `__MSG_extDescription__` placeholders driven by `_locales/en/messages.json`.

### Bug Fixes
- **Pomodoro Local-Date Midnight Rollover** — Replaced UTC date keys (`toISOString().split('T')[0]`) with local-calendar `getLocalDateString()` across `modules/storage.js` and `background.js`, preventing premature or delayed day resets in non-UTC timezones.
- **Backup Restore Escape & File-Picker Cancellation** — Guarded the Settings modal `Escape` handler when the restore confirmation dialog or What's New overlay is open, and added `input.addEventListener('cancel', ...)` (plus empty-selection cleanup) in `importData()` so cancelling the file picker resets the `Import Your Data` button cleanly (`settings/settings.js`).
- **Context-Menu Notes Web Clipper** — Removed the redundant `'note_'` ID prefix (`id = Date.now()`) so right-click clipped notes save under `note_<id>` rather than `note_note_<id>`, and added null-safe `tab?.title` handling (`background.js`).
- **IPv4 `getFriendlyName()` Parsing** — Fixed IPv4 URL label generation in `modules/utils.js` to return the first octet (e.g., `"192"` for `192.168.1.1`) instead of the second octet.
- **Tracked Quick Links Icon Library (`icon-paths.json`)** — Removed `icon-paths.json` from `.gitignore` and tracked all 50 Quick Links monochrome SVG paths in source control so preset icons resolve reliably at runtime.

### Data Integrity
- **Pomodoro 30-Day Daily History Archival** — Completed focus sessions and day rollovers now archive prior-day counts into `pomodoroHistory` capped at `MAX_POMODORO_HISTORY` (30 days), deduplicated by date (retaining the highest count) and sorted newest-first (`modules/storage.js`).
- **State Preservation Across Updates & Restarts** — `resolveInstalledPomodoroState()` preserves today's session count and active timer state across extension updates and reloads (including upgrades from `v1.2.4` where `pomodoroHistory` is `undefined`) while archiving stale previous-day stats instead of discarding them.
- **Pure Read-Only `Store.getDailyStats()`** — Kept `Store.getDailyStats()` strictly read-only without side-effect storage writes while reporting `{ date: today, count: 0 }` when stored stats belong to a previous local date.

### Privacy and Security
- **Privacy Policy Synchronization (`PRIVACY_POLICY.md`)** — Updated disclosures to document local `IndexedDB` (`acrylic-media`) storage and cleanup for uploaded wallpaper media, external Google Fonts stylesheet requests (`fonts.googleapis.com` / `fonts.gstatic.com`), HTML5 Audio chime playback in the offscreen document, direct Google Web Search navigation, and removal of the unmounted clipboard history mention from Section 2.
- **Zero-Permission Search Preserved** — Confirmed `"search"` permission remains absent from both Chrome and Firefox manifests.

### Maintenance
- **Legacy & Obsolete Script Removal** — Deleted the unused legacy `src/` directory and the tracked `fix-innerhtml.js` migration script (now gitignored) to eliminate dead code and prevent SVG/DOM regressions.
- **Source Comment Encoding Fix** — Fixed 5 UTF-8 mojibake comment sequences in `modules/quicklinks.js`.
- **Automated Test & Audit Suites** — Configured `package.json` (`1.3.2`) with `npm test` (`node --test tests/*.test.js`), added `tests/pomodoro-history.test.js` (11 timezone, rollover, cap, and v1.2.4 upgrade tests), added `tests/update-notification.test.js` (10 upgrade-detection, dismissal, multi-tab sync, What's New, reduced-motion, and v1.2.4 compatibility tests), and added `tests/release-audit.test.js` validating manifests, imports, assets, 50 icon keys, 8 theme selectors, URL utilities, and zero Pro/telemetry defaults.
- **Release & Compliance Documentation** — Aligned `README.md`, `docs/Launching.md`, `docs/LAUNCH_ASSETS.md`, and `store/featured_badge_pitch.txt` with verified `v1.3.2` functionality; added `docs/PLATFORM_RESILIENCE.md` as a post-v2 compliance checklist.

---

## v1.2.5 — 2026-09-06

*Focus: Production reliability, internationalization readiness, and zero-debt codebase hygiene.*

### Added
- **Test Infrastructure** — Added minimal `package.json` with `node --test` runner so `npm test` discovers and runs `tests/utils.test.js`. Four tests covering `sanitizeUrl`, `isValidUrl`, `getDomain`, and `getFriendlyName` now guard against regressions.
- **Internationalization Scaffold** — `_locales/en/messages.json` populated with `extName` and `extDescription` keys. Both `manifest.json` and `manifest_firefox.json` updated to use `__MSG_extName__` and `__MSG_extDescription__` placeholders, enabling Chrome and Firefox to load translations from `messages.json` at runtime.

### Changed
- **`glassConfirm()` Modal Dialog** — Replaced the native browser `confirm()` popup in `settings/settings.js` with a custom promise-based `glassConfirm()` glassmorphism modal. This removes the browser's native dialog dependency, supports custom labels (Confirm/Cancel), and integrates with the extension's visual language.
- **CHANGELOG Completeness** — Added the missing `### Changed` sub-heading to the v1.2.4 entry so all v1.2.4 theme crossfade improvements are properly categorized.

### Fixed
- **`glassConfirm()` Promise Resolution** — Resolved a critical JavaScript scope bug where `cleanupGlassConfirm()` called `resolve()` from outside the `new Promise()` executor arrow function, causing `ReferenceError: resolve is not defined` whenever a user clicked Confirm, Cancel, or pressed Escape. Fixed by declaring `let activeResolve = null` at the outer `glassConfirm()` scope, assigning `activeResolve = resolve` inside the executor, and invoking `activeResolve(result)` inside the cleanup function.
- **`getFriendlyName()` IP Address Parsing** — `getFriendlyName()` in `modules/utils.js` was incorrectly returning the second octet for private IP addresses. For `http://192.168.1.1` it returned `"168"` instead of `"192"`. Added an explicit IP address check before the general domain-parsing logic so private IPs return their first octet, matching user expectations.
- **Context Menu Note ID Prefix** — `background.js` was creating context menu notes with `id = 'note_' + Date.now()`, then `storage.set()` was redundantly prepending `note_` to the key again, resulting in double-prefixed storage keys (`note_note_<timestamp>`). Fixed by removing the `note_` prefix from the ID assignment, letting the storage layer handle it consistently.
- **Quick Links Monochrome Icons** — `icon-paths.json` was listed in `.gitignore`, preventing the file from being committed to the repository. The file is required at runtime for monochrome SVG icon rendering in Quick Links. Removed from `.gitignore` and committed alongside its identical twin at `assets/icon-paths.json`.

### Refactored
- **Legacy `src/` Directory Removed** — Deleted the entire `src/` directory (36 files, 16,737 lines, 587 KB). This was the pre-v1.1.4 codebase snapshot that was never referenced by any version of `manifest.json` or `newtab.html`. Git history confirms it shipped inert to CWS once in v1.1.3 while the active extension ran from the root tree. Removing it eliminates 587 KB of stale, vulnerable code from the repository.

### Documentation
- **`.gitignore` Cleanup** — Removed misleading comment directives and stale documentation ignore patterns from `.gitignore`, replacing them with clear, accurate comments for each entry.

---

## v1.2.4 — 2026-08-16

*Focus: Seamless background transitions and visual polish.*

### Changed
- **Theme Crossfade Architecture** — Refactored `crossfadeTheme()` in `modules/background.js` to use a cinematic ghost-overlay snapshot of the previous computed background, rather than fading the live `#theme-layer` in place. This decouples the swap timing from the user's GPU compositing rate and eliminates mid-transition transparency artefacts.
- **Wallpaper Swap Pipeline** — Replaced the simultaneous fade-out / fade-in of the two image layers with a snap-behind technique: the outgoing layer is faded, the new layer is mounted already-rendered underneath, then the ghost is dissolved. Palette → Wallpaper transitions gained a separate ghost-overlay path because the destination layer is a fullscreen image rather than a CSS gradient.

### Fixed
- **Cross-Mode Background Transitions:** Resolved a visual glitch where switching between solid palettes and image wallpapers caused a harsh black flash. The system previously faded both layers independently, causing mid-transition transparency. This was completely rewritten to use a cinematic ghost-overlay crossfade (for Palette → Wallpaper) and a snap-behind technique (for Wallpaper → Palette), matching the premium smoothness of same-mode transitions with zero black bleed-through.

---

## v1.1.4 — 2026-08-15

*Focus: Interaction reliability, URL validation robustness, ambient media, and security.*

### Added
- **Local Media Wallpapers** — Users can now upload local video loops (`.mp4`, `.webm`) or images up to ~50MB directly from their device to use as ambient backgrounds. Files are stored efficiently and privately in the browser's native IndexedDB via `modules/video-store.js`.
- **Wallpaper Settings Overhaul** — The settings panel was redesigned to feature a modern, dashed-border upload dropzone for local media, and a streamlined input layout for image URLs.

### Fixed
- **Quick Links Double-Click Bug** — Resolved a race condition where transferring window focus from the browser Omnibox to the webpage triggered an unconditional DOM teardown of quick link tiles mid-click. The browser natively swallowed the event because the `mousedown` target was detached before `mouseup`. Fixed by implementing a deterministic `renderSignature` diffing check in `modules/quicklinks.js` to preserve existing DOM nodes if the tile data hasn't changed.
- **Top Sites Render Optimization** — `refreshTopSites()` now performs a deep comparison of the incoming Chrome top sites array against the currently rendered `topSiteLinks`. The expensive `renderLinks()` routine is now completely bypassed if the top sites have not mutated, eliminating layout thrashing whenever the browser window regains focus.
- **Quick Links URL Rejection** — Resolved an issue where saving protocol-less URLs (e.g. `youtube.com/watch?v=...` or `youtu.be`) in the manage panel would silently fail. Changed to `type="text"` to allow the custom sanitizer to correctly prepend `https://`.
- **Localhost and IP Domain Support** — Removed the `.` (dot) requirement from the Quick Links URL validator. Users can now save `localhost:8080`, IPs, and single-word subdomains without them being incorrectly flagged as invalid.
- **Search Bar Navigation Unaffected** — URL validation logic was bifurcated. The search bar retains its original dot-requiring heuristic (`isValidSearchUrl`), ensuring that typing `localhost` in the search bar still triggers a web search, not navigation.
- **Wallpaper URL Robustness** — Rewrote `normalizeWallpaperUrl` to use the same `sanitizeUrl()` + `isValidUrl()` pipeline used by Quick Links, eliminating the strict regex that rejected valid protocol-less image URLs.
- **YouTube Wallpaper Detection** — Reverted the YouTube iframe detection logic to the stable v1.1.2 approach (load event fallback + 10s timeout) since YouTube's strict CSP now permanently blocks `postMessage` communication to `chrome-extension://` origins. The broken mute button logic was completely removed since audio control is no longer possible.

### Security
- **XSS Prevention in Custom Links** — Patched a vulnerability where `javascript:alert(1)` URIs could bypass the sanitizer and be saved to storage. Added a strict post-sanitization `isValidUrl()` gate to both Quick Links save paths.

---

## v1.1.3 — 2026-07-25

*Focus: Compositor bugfix, hardware layout protection, and zero-maintenance feedback loop.*

### Fixed
- **Sidebar Glassmorphism Regression** — Removed `will-change: transform` from `.left-dock / #left-dock` in `css/layout.css`. This property was silently promoting the dock container to an isolated GPU compositing layer in Chromium, causing `backdrop-filter: blur(40px)` on all child `.ql-pill` elements to stop blending against the background. Glass tint on the left app bar is fully restored.
- **Broken Uninstall URL** — The previous `chrome.runtime.setUninstallURL('https://forms.gle/PLACEHOLDER')` was routing uninstalling users to a dead Firebase "Dynamic Link Not Found" page. Replaced with a reliable external Tally.so endpoint.

### Added
- **Tally.so Uninstall Feedback Loop** — `chrome.runtime.setUninstallURL` now points to a hosted Tally.so form. Zero local files, zero hosting, zero maintenance. Responses appear instantly in the Tally dashboard. Fully disclosed in `PRIVACY_POLICY.md §3.6`.
- **Firefox Add-ons Support** — Added `manifest_firefox.json` with `browser_specific_settings.gecko` targeting Firefox 109.0+ and Mozilla's required `data_collection_permissions`. Acrylic is now available on [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/acrylic-new-tab/).

### Changed
- **Hardware Layout Protection** — Added `@media screen and (max-height: 900px)` block in `css/panels.css` giving `.quick-tools-panel` a capped `82vh` height with glassmorphism webkit scrollbars. Prevents panel overflow and clipping on 1366×768 and 1536×864 laptop displays.
- **Privacy Policy** — Updated `Last Updated` date to July 17, 2026. Added §3.6 disclosing the voluntary, anonymous Tally.so uninstall feedback redirect in full legal detail.

### Removed
- **Bloated Custom Uninstall Page** — Deleted the `uninstall/` directory and its `src/pages/uninstall/` mirror (310 lines of HTML/CSS/JS). Replaced entirely by the external Tally.so link. This reduces extension package size and eliminates the risk of Chrome deleting local extension files before the redirect page can load.

### Documentation
- **`search` Permission Scrub** — The `search` permission was removed from all manifest files and documentation in this cycle. Web search now uses `window.location.href` navigation directly, which requires zero permissions. The stale `chrome.search.query()` reference in the v1.0.0 compliance notes and `store/cws_long_description.txt` has been corrected to prevent CWS policy rejection.


---

## v1.1.2 — 2026-06-30

*Focus: Chrome Web Store launch hotfix.*

### Fixed
- **Rate Us Link** — Replaced the placeholder extension ID with the real Chrome Web Store extension ID (`cfoafjghblbnolmmkglboeddfpohjihi`) in `settings/settings.js`. The "Rate Acrylic" button now correctly opens the actual CWS review page.

---

## v1.1.1 — 2026-05-29

*Focus: Premium micro-interactions, cinematic UI polish, and timer reliability.*

### Added
- **Search Bar Identity** — Default web search icon upgraded to a polished, recognizable design for a more premium search bar appearance.
- **AI Destination Picker** — Engine picker button now features a glass border and interactive hover/active states, making the AI destinations (ChatGPT, Gemini, Claude, Perplexity, Grok, DeepSeek) clearly visible as interactive options.
- **Custom Glassmorphism Tooltips** — Replaced native browser `title` tooltips with a custom glassmorphism tooltip system using event delegation for zero-flicker pointer mechanics. Sidebar dock tooltips delayed 600ms on hover, suppressed during drag or when panel is open. Preset library tooltips use accelerated 300ms delay.
- **Update Notification Engine** — New `modules/update-banner.js` module. Glassmorphic "What's New" banner appears once after each extension update. Waits 2400ms post-boot to avoid fighting the curtain/entry animation. Dismiss with buttery 600ms blur melt-away.
- **Animated Tile Removal (FLIP)** — Deleting a Quick Link now triggers a hardware-accelerated FLIP exit animation (blur + scale out) rather than instantly disappearing.
- **Micro-Interaction Upgrades** — 1.56 spring-overshoot pop-in for remove badges, box-shadow pulses on input focus, press-state scale transformations for buttons.
- **`icons/google-classic.svg`** — New multicolor Google "G" vector icon asset.

### Changed
- **Quick Links Manage Panel Animation** — Entrance upgraded from `0.6s` to `1s cubic-bezier(0.16, 1, 0.3, 1)` with mid-animation blur dissolve (`filter: blur(3px) → blur(0)`). Stagger tiers widened from `0–370ms` to `120–680ms`. Internal section slide distance increased from `10px` to `14px`.
- **Long Break Duration** — Changed from 60 minutes to 30 minutes in both `background.js` (`MODE_DURATION`) and `panels/pomodoro.js` (`MODES`).
- **Quick Links Module** — Major logic refinements (+243 lines): enhanced FLIP exit animations, improved mono-icon rendering, Quick Add library behavior improvements.
- **Component Styles** — Refined CSS in `css/components.css` (+68 lines) and `css/panels.css` (+58 lines).

### Fixed
- **Pomodoro Offscreen Audio Race Condition** — Wrapped offscreen document creation in an async IIFE with `try/finally` so `creatingOffscreen` is always cleared, even if `chrome.offscreen.createDocument()` rejects. Concurrent callers now await the full creation + 150ms warm-up delay instead of skipping it.
- **Tooltip Ghost Bug** — Resolved the native "Drag Dock to reposition" tooltip appearing when edit layout mode was not active.

### Architecture
- `readfirst.md` §6 updated: panel timing contract changed from `0.6s` to `1s`.
- `readfirst.md` §8 updated: glassmorphism tooltip behavior documented for all three Quick Links surfaces.

---

## v1.0.1 — 2026-05-01

*Focus: Boot sequence lockdown, premium OLED reveal, and production hardening.*

### Added
- **Pure CSS Boot Curtain** — Replaced the buggy JS-based background fade with a bulletproof, GPU-accelerated `::after` pseudo-element (`.fade-in-from-black`). Hardcoded in HTML, `@keyframes fade-out-cover`, `1s` duration, `200ms` delay, Material standard easing. `prefers-reduced-motion` disables animation and sets `opacity: 0 !important`.
- **180ms Intentional JS Delay** — `newtab.js → initApp()` Step 0: `await new Promise(resolve => setTimeout(resolve, 180))`. Ensures the GPU has composited the black overlay before JS starts mutating the DOM.
- **1.86s Cinematic Foreground Stagger** — Clock → Greeting → Search → Sidebar emerge through the dissolving curtain via `acrylic-loaded` class cascade.
- **Architecture Documentation Lockdown** — `readfirst.md`, `AGENTS.md`, and `Improvements.md` updated with exact timing rules and explicit prohibitions against JS-based boot curtain management.

### Changed
- **Default Theme** — Set to `carbon` so the `#000` curtain melts seamlessly into a `#000` background for flawless OLED aesthetic.
- **Background Layer Rendering** — Background elements (`#bg-layer`, `#bg-overlay`, `#bg-grain`) made visible immediately (opacity 1). `anim-bg` and animated fade/bloom removed from background layers.

### Fixed
- **YouTube Embed Handshake** — Added `enablejsapi: '1'` parameter to resolve Error 153 and cinematic curtain playback issues (`2d8ae2e`).
- **Search Auto-Focus Removed** — Eliminated the aggressive auto-focus that was popping up the typing cursor on every new tab load (`3409ed2`).
- **Wallpaper Sync & Theme Transitions** — Resolved wallpaper ghost crossfading and theme switching inconsistencies.

### Deprecated
- `clearThemeRevealHold()` / `holdThemeReveal()` — Now no-op compatibility stubs in `modules/background.js`. The old JS-based hold/clear boot reveal system is permanently retired.

### Security
- Production `.zip` audited and packaged for Chrome Web Store submission.

---

## v1.0.0 — 2026-04-19

*Initial Chrome Web Store release.*

### Core Architecture
- **Manifest V3 Native** — Pure ES modules, no bundler, no transpiler, no service worker dependency for rendering. Critical render path never waits on `chrome.runtime`.
- **Zero Build System** — Extension loads directly from source files. No npm, Webpack, Vite, or any build step.
- **Privacy Sovereignty** — Zero telemetry, zero accounts, zero analytics, zero external API calls (except favicon fetch). All data stored locally via `chrome.storage.sync` (preferences) and `chrome.storage.local` (app data).

### Features
- **Productivity Suite (Quick Tools Panel)**
  - ✅ Smart Tasks — Scribble strike animations (3 pattern variants), progress tracking, reward states, incremental DOM rendering.
  - ⏱️ Pomodoro Timer — 25/5/60 min modes, ambient sounds (rain, cafe, fireplace), offscreen audio via `chrome.offscreen`, desktop notifications, daily session counter.
  - 📝 Notes — Persistent draft saving, rich text, context menu "Save to Acrylic Notes".
  - 🗂️ Tabs Manager — Live DOM-synced open tab management via optional `tabs` permission.
  - 🧩 Extensions Manager — Full `chrome.management` interface for toggling extensions.
  - 📋 Clipboard Manager — Caches last 20 copied items.
- **Quick Links System** — Three visual modes:
  - Left sidebar dock: glass squircle tiles, monochrome SVG icons, manual mouse drag reordering, Geist labels.
  - Bottom row: soft squircle favicon tiles, full-color icons inside glass shell.
  - Manage panel: active links grid, custom URL/name form, 50-app SVG preset library (`MONO_ICONS`), `evenodd` vector clipping.
- **8 Premium Themes** — Carbon, Deep Blue, Aurora, Espresso, Rose Noir, Synthwave, Midnight, Slate. Applied via `#app-body.theme-*` selectors.
- **Dynamic Backgrounds** — Custom wallpaper URLs, YouTube video ambient wallpapers (via `youtube-nocookie.com` iframe), wallpaper ghost crossfading.
- **Dynamic Background Brightness Adaptation** — Canvas-based BT.709 luminosity sampling auto-flips text/UI colors on bright wallpapers.
- **Zen Mode** — Single-click distraction-free mode with pure `#000` background and retro-mechanical flip clock.
- **Search & AI Bar** — Default web search via Chrome Search API (respects user's browser default), plus AI destinations: ChatGPT, Claude, Gemini, Perplexity, Grok, DeepSeek.
- **Glassmorphism Architecture** — `rgba(255,255,255,0.04)` fill, `backdrop-filter: blur(16px)`, `1px solid rgba(255,255,255,0.08)` borders, grain texture overlay (`--bg-grain-opacity: 0.035`).
- **Keyboard Shortcuts** — `/` (focus search), `Ctrl+K` / `⌘K` (focus search), `T` (toggle tasks), `Ctrl+,` / `⌘,` (preferences), `Escape` (exit/blur).
- **Data Portability** — Full JSON Export/Import via Preferences panel.
- **Onboarding Flow** — First-run welcome card with search and AI destination selection.

### Accessibility
- WCAG `:focus-visible` glass-themed focus rings.
- `prefers-reduced-transparency` — Solid opaque panels.
- `prefers-reduced-motion` — Disables all entry animations, boot overlay instant.

### Internationalization (Tier 1)
- Declarative `_locales/en/messages.json` with `default_locale: "en"`.
- Locale-aware dates via `undefined` locale (browser-native formatting).
- 10-language greeting lookup table (en, es, fr, de, pt, ja, zh, ko, ar, hi).
- CSS logical properties (`margin-inline-start`, `text-align: start`) for RTL support.
- RTL shadow inversion via `--shadow-x-sm` / `--shadow-x-lg` CSS variables.

### Compliance
- GPLv3 license headers applied to all source files.
- `PRIVACY_POLICY.md` — 12-section privacy policy with per-permission justification.
- `tabs` moved to `optional_permissions` to eliminate "Read your browsing history" install warning.
- Web search navigates via `window.location.href` — no `search` permission required. AI destinations open their respective URLs directly. *(Note: the `search` permission reference was removed in v1.1.3 — see Documentation note above.)*

---

*For the latest highlights, see the [README](README.md). For the future roadmap, see [Improvements.md](Improvements.md) (local-only).*
