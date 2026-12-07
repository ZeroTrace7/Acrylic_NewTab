# Acrylic — Launch Assets & Marketing Copy Playbook

> **Purpose:** Canonical repository for release announcements, social copy, and community marketing materials across Reddit, Product Hunt, X/Twitter, and developer forums.  
> **Operational Guide:** For store submission procedures, packaging commands, and screenshot specifications, refer to [docs/Launching.md](Launching.md).

---

## 1. Release Placeholders

When preparing a release announcement, replace the following template variables:

| Variable | Description | Example |
|---|---|---|
| `[RELEASE_VERSION]` | Semantic version number | `v1.3.2` |
| `[RELEASE_DATE]` | Release date (ISO or friendly) | `December 2026` |
| `[HIGHLIGHT_FEATURE]` | Primary feature or focus of the release | `Pomodoro 30-day history, Notes clipper & restore UX fixes` |
| `[CHROME_STORE_URL]` | Official Chrome Web Store URL | `https://chromewebstore.google.com/detail/acrylic-new-tab/cfoafjghblbnolmmkglboeddfpohjihi` |
| `[FIREFOX_AMO_URL]` | Official Firefox Add-ons URL | `https://addons.mozilla.org/en-US/firefox/addon/acrylic-new-tab/` |
| `[GITHUB_REPO_URL]` | Official GitHub repository | `https://github.com/ZeroTrace7/Acrylic_NewTab` |

---

## 2. Core Evergreen Messaging

These verified feature claims apply to Acrylic's shipping baseline and may be drawn into any post:

### Productivity Toolkit
- ⏱️ **Pomodoro Timer**: Structured 25-min focus, 5-min short break, and 30-min long break intervals with start and end audio chimes and 30-day session history archival.
- ✅ **Smart Tasks**: Hand-drawn scribble strike-through animations, live progress bar, and completion celebration.
- 📝 **Notes + Web Clipper**: Persistent local plain-text notepad with browser right-click context menu ("Save to Acrylic Notes") to clip web snippets instantly.
- 🗂️ **Tab Manager**: Search open tabs, quick tab switching, and saved tab groups (requested on-demand via optional permission).
- 🧩 **Extensions Manager**: One-click toggle and inspection of browser extensions via `chrome.management` without leaving the new tab.

### Visual Design & Aesthetics
- 🎨 **8 Handcrafted Themes**: Midnight, Deep Blue, Aurora, Rose Noir, Espresso, Forest, Carbon, and Synthwave.
- 🪟 **Frosted Glass UI**: Hardware-accelerated CSS `backdrop-filter`, subtle film grain overlay, and custom glassmorphism scrollbars.
- 🎥 **Dynamic & Video Wallpapers**: Support for custom image URLs, local image/video uploads (`.mp4`, `.webm` in IndexedDB), and looping YouTube video backgrounds with optional referer masking.
- ☀️ **Intelligent Brightness Adaptation**: Canvas-based luminance sampling automatically flips UI text and accent contrast on bright wallpapers.
- 🌙 **Zen Mode**: Instant blackout canvas (`#000`) featuring a retro mechanical flip clock for distraction-free focus.
- ✨ **Fluid Micro-Interactions**: Spring-overshoot badge pops and FLIP exit animations for link deletion.

### Architecture & Privacy
- ⚡ **Sub-100ms Load Time**: Zero bundlers, zero virtual DOM overhead. Pure ES modules loaded natively via `<script type="module">`.
- 🔒 **Zero Telemetry**: 100% local storage via `chrome.storage.sync`, `chrome.storage.local`, and local `IndexedDB` (for uploaded media). No accounts, no analytics, no external tracking.
- 🛠️ **Vanilla Web Stack**: Pure ES modules and modern CSS custom properties. No React, no Tailwind, no build step.
- 📜 **Open Source (GPL-3)**: Transparent codebase licensed under GNU General Public License v3. Completely free with zero paywalls.
- 🌐 **Cross-Browser Support**: Google Chrome, Mozilla Firefox, Microsoft Edge, and Brave.

---

## 3. Community Launch Copy

### 3.1 Reddit: r/productivity

**Title:** Acrylic — A Glassmorphism New Tab with Pomodoro, Tasks, Notes, and Zero Tracking (Chrome + Firefox)

**Body:**

**Acrylic [RELEASE_VERSION]** is available on both Chrome and Firefox Add-ons.

Acrylic is a lightweight, frosted-glass replacement for your new tab page that pairs a calm visual aesthetic with a focused daily productivity suite:

**What's Built In:**
- ⏱️ **Pomodoro Timer**: 25min focus, 5min short break, 30min long break with start & end chime notifications and 30-day session history.
- ✅ **Smart Tasks**: To-do list with scribble strike-through animations and live progress tracking.
- 📝 **Notes + Web Clipper**: Persistent local plain-text scratchpad. Right-click any text on the web to clip it directly to your notes.
- 🗂️ **Tab Manager**: Search open tabs in the current window, switch instantly, or save tab groups for later.
- 🧩 **Extensions Manager**: Toggle and inspect installed extensions in one click without opening browser settings.
- 🎨 **8 Dark Themes**: Midnight, Deep Blue, Aurora, Rose Noir, Espresso, Forest, Carbon, and Synthwave.
- 🎥 **Wallpapers & Ambient Video**: Custom image links, local image/video uploads (`.mp4`/`.webm`), or YouTube video loops with automatic text brightness adaptation.
- ⌨️ **Keyboard Shortcuts**: `/` or `Ctrl+K` → search, `T` → tasks, `Ctrl+,` → preferences, `Escape` → Zen Mode.

**Why It's Different:**
- **Instant Sub-100ms Load**: No React hydration, no Webpack bundles. Native ES modules render directly from source.
- **Zero Telemetry**: All data stays 100% local in your browser. No accounts, no cloud sync, no tracking scripts.
- **Glassmorphism Aesthetic**: Hardware-accelerated backdrop blur, subtle grain texture, and custom glass scrollbars.
- **Responsive & Accessible**: Optimized for laptop and ultrawide screens. Respects `prefers-reduced-motion` and `prefers-reduced-transparency`.

**Install Links:**
- 🔗 Chrome Web Store: https://chromewebstore.google.com/detail/acrylic-new-tab/cfoafjghblbnolmmkglboeddfpohjihi
- 🔗 Firefox Add-ons: https://addons.mozilla.org/en-US/firefox/addon/acrylic-new-tab/
- 🔗 GitHub (Source & Manual Install): https://github.com/ZeroTrace7/Acrylic_NewTab

100% free with zero paywalls, GPL-3 licensed open source. The code you see in the repository is the exact code that runs in your browser.

---

### 3.2 Reddit: r/unixporn

**Title:** [OC] Acrylic — Glassmorphism New Tab with Pomodoro, Tasks, and Notes. Zero Telemetry. (Chrome + Firefox)

**Body:**

**Acrylic [RELEASE_VERSION]** is a pixel-perfect, frosted-glass replacement for your new tab page. Engineered natively for Manifest V3 with zero bundler overhead, local-first storage, and zero telemetry.

**Visual Highlights:**
- 8 handcrafted dark themes (Midnight, Deep Blue, Aurora, Rose Noir, Espresso, Forest, Carbon, Synthwave)
- Hardware-accelerated CSS `backdrop-filter: blur(16px)` with subtle layered noise grain
- Custom low-opacity glassmorphism webkit scrollbars
- Cinematic FLIP exit animations for link management
- Automatic wallpaper luminance sampling to adapt text contrast dynamically
- YouTube video wallpaper streaming with declarativeNetRequest referer masking
- Blackout Zen Mode (`#000` canvas with mechanical flip clock)

**Productivity Suite:**
- Pomodoro timer (25/5/30 intervals with start/end audio chimes and 30-day history archival)
- Task list with live progress counter and scribble strike animations
- Plain-text notepad with right-click context menu web clipping
- Tab manager with search and saved tab groups
- Fast browser extension manager (`chrome.management`)

**The Stack (Zero-Build Philosophy):**
- Pure ES modules (no bundler, no transpiler, no node_modules)
- Vanilla CSS with custom properties (no Tailwind, no preprocessors)
- Native Manifest V3 (built natively, not migrated from V2)
- Lightweight service worker (~300 lines)
- Zero external tracking or analytics
- Sub-100ms cold start

**Links:**
- Chrome Web Store: https://chromewebstore.google.com/detail/acrylic-new-tab/cfoafjghblbnolmmkglboeddfpohjihi
- Firefox Add-ons: https://addons.mozilla.org/en-US/firefox/addon/acrylic-new-tab/
- Source Code: https://github.com/ZeroTrace7/Acrylic_NewTab

100% free with zero paywalls, licensed under GPL-3. Fork it, customize it, or inspect every line of source code directly.

---

### 3.3 Reddit: r/chrome_extensions

**Title:** Acrylic — A Native Manifest V3 Glassmorphism New Tab with Tasks, Pomodoro, and Zero Tracking

**Body:**

Hey r/chrome_extensions,

Sharing **Acrylic [RELEASE_VERSION]**, an open-source new tab extension focused on speed, aesthetics, and privacy.

Instead of bundling heavy framework runtimes that take 300ms+ to hydrate state on every new tab, Acrylic was built from the ground up for Manifest V3 using **pure ES modules and vanilla CSS**. The result is a sub-100ms instant load without background lag.

**Key Tools:**
- Floating Tasks panel with scribble strike animations and progress metrics
- Pomodoro timer with 25/5/30 cycles, start/end chimes, and 30-day session history
- Plain-text scratchpad notes with right-click context menu clipping
- Tab manager to search, save, and restore tabs
- Extensions manager to toggle extensions in one click
- 50 Quick Links presets with drag-and-drop reordering and local JSON backup/restore

**Privacy Architecture:**
- Zero analytics, telemetry, or network pings
- All data stored locally in `chrome.storage.sync` and `chrome.storage.local`
- Minimal static permissions; sensitive permissions (like `tabs`) are requested on-demand

**Try it out:**
- Chrome Web Store: https://chromewebstore.google.com/detail/acrylic-new-tab/cfoafjghblbnolmmkglboeddfpohjihi
- GitHub: https://github.com/ZeroTrace7/Acrylic_NewTab

Feedback and feature ideas are welcome!

---

## 4. Product Hunt Launch Copy

### Tagline (60 chars max)
A fast, private frosted-glass new tab for deep focus.

### Short Description (250 chars max)
Acrylic turns your new tab into a calm glassmorphism dashboard with Pomodoro, tasks, notes, and custom themes. Sub-100ms instant load, zero telemetry, and 100% local data. Free and open source for Chrome, Firefox, Edge, and Brave.

### Product Hunt Maker Comment Template
Hey Product Hunt! 👋

I built **Acrylic** because most new tab extensions force you to choose between bloated corporate dashboards full of trackers, or barebones clock-only pages with no useful productivity tools.

Acrylic combines a hardware-accelerated frosted-glass interface with a complete focus toolkit:
1. **Pomodoro Timer & Daily Tasks**: Built right into the dashboard with scribble-strike animations, start/end chimes, and 30-day session history.
2. **Notes with Web Clipper**: Right-click any text on the web to clip it directly to your new tab notes.
3. **Sub-100ms Speed**: Built natively for Manifest V3 with pure ES modules. No React, no Webpack, zero bundler overhead.
4. **100% Local & Private**: Zero telemetry, zero accounts, and zero cloud tracking. Your data stays on your machine.

Acrylic is completely free with zero paywalls, and the complete codebase is open source under GPL-3.

Would love to hear your thoughts and feedback!

---

## 5. X / Twitter Release Drafts

### Tweet 1: Release Announcement
Acrylic [RELEASE_VERSION] is live! 🪟✨

A frosted-glass new tab dashboard built for focus:
⏱️ Pomodoro timer & start/end chimes
✅ Smart tasks with scribble animations
📝 Notes + right-click web clipping
🎨 8 dark themes & video wallpapers
⚡ Sub-100ms instant load

Chrome: https://chromewebstore.google.com/detail/acrylic-new-tab/cfoafjghblbnolmmkglboeddfpohjihi
Firefox: https://addons.mozilla.org/en-US/firefox/addon/acrylic-new-tab/
GitHub: https://github.com/ZeroTrace7/Acrylic_NewTab

### Tweet 2: Architecture & Dev Focus
Most new tab extensions bundle heavy frameworks and take 300ms+ to paint.

Acrylic is built differently:
• Native Manifest V3
• Pure ES modules (zero bundlers)
• Vanilla CSS
• Lightweight service worker
• Zero telemetry, 100% local storage

100% free & open source (GPL-3).
https://github.com/ZeroTrace7/Acrylic_NewTab

### Tweet 3: Privacy & Aesthetics Focus
Replace your blank new tab with frosted glass and deep focus.

Zero telemetry. Zero accounts. Zero analytics. Just your tasks, notes, pomodoro timer, and clean glassmorphism aesthetics.

Available on Chrome, Firefox, Edge, and Brave.
https://github.com/ZeroTrace7/Acrylic_NewTab
