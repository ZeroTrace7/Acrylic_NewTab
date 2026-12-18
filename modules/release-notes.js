/*
 * Acrylic - New Tab
 * Copyright (C) 2026 Shreyash Gupta
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3.
 */

/* ============================================================
   ACRYLIC — modules/release-notes.js
   Single authoritative source for versioned release notes and
   pure update-notification state resolution.
   ============================================================ */

export const RELEASE_NOTES = {
  '1.0.1': {
    title: 'Acrylic v1.0.1 is here!',
    subtitle: "Here's what's improved in your latest update.",
    highlights: [
      { icon: '⚡', text: 'Faster, smoother boot sequence' },
      { icon: '🔧', text: 'Fixed wallpaper sync & theme transitions' },
      { icon: '🎨', text: 'Polished UI animations & micro-interactions' },
    ],
    items: [
      { icon: '⚡', text: 'Faster, smoother boot sequence' },
      { icon: '🔧', text: 'Fixed wallpaper sync & theme transitions' },
      { icon: '🎨', text: 'Polished UI animations & micro-interactions' },
    ],
  },
  '1.1.1': {
    title: 'Acrylic v1.1.1 is here!',
    subtitle: "Here's what's improved in your latest update.",
    highlights: [
      { icon: '🔍', text: 'Polished search bar & AI destination picker' },
      { icon: '✨', text: 'Custom glassmorphism tooltips & panel animations' },
      { icon: '🍅', text: 'Pomodoro audio engine rebuilt for reliable playback' },
    ],
    items: [
      { icon: '🔍', text: 'Polished search bar icon & discoverable AI destination picker' },
      { icon: '✨', text: 'Custom glassmorphism tooltips & cinematic panel animations' },
      { icon: '🍅', text: 'Pomodoro audio engine rebuilt for 100% reliable playback' },
    ],
  },
  '1.1.3': {
    title: 'Acrylic v1.1.3 is here!',
    subtitle: "Here's what's improved in your latest update.",
    highlights: [
      { icon: '🔒', text: 'Zero-permission web search for full privacy' },
      { icon: '🎨', text: 'Sidebar icons restored with full icon library' },
      { icon: '🛡️', text: 'CSP-hardened SVG rendering across all panels' },
    ],
    items: [
      { icon: '🔒', text: 'Removed search permission — zero API footprint, full privacy' },
      { icon: '🎨', text: 'Sidebar icons fully restored with the complete icon library' },
      { icon: '🛡️', text: 'CSP-hardened SVG rendering across all panels & components' },
    ],
  },
  '1.3.2': {
    heading: 'Acrylic 1.3.2',
    title: 'Acrylic v1.3.2 is here!',
    subtitle: 'Quiet refinements across focus tracking, notes, and backups.',
    highlights: [
      {
        iconKey: 'clock',
        title: 'Pomodoro history',
        description: '30-day session tracking with local midnight rollover.',
      },
      {
        iconKey: 'notes',
        title: 'Notes & Quick Links',
        description: 'More reliable web clipping and smarter link naming.',
      },
      {
        iconKey: 'backup',
        title: 'Backup & restore',
        description: 'Polished glass restore dialog and smoother file picking.',
      },
    ],
    items: [
      { icon: '🍅', text: 'Pomodoro 30-day history archival & local-date midnight rollover' },
      { icon: '💾', text: 'Glassmorphic backup restore dialog & file-picker fixes' },
      { icon: '📝', text: 'Notes web clipper reliability & right-click save fix' },
      { icon: '🔗', text: 'Quick Links 50-icon library, drag reorder & IPv4 naming' },
      { icon: '🖼️', text: 'Wallpapers — local media upload, image URL & YouTube' },
      { icon: '🎨', text: 'Glassmorphism UI — 8 themes & brightness adaptation' },
      { icon: '⏱️', text: 'Pomodoro Timer with start & end audio chimes' },
      { icon: '✅', text: 'Smart To-Do list with scribble strike animations' },
      { icon: '🗂️', text: 'Tabs Manager & Extensions Manager panels' },
      { icon: '🌙', text: 'Zen Mode flip clock, Layout Editor & JSON backups' },
    ],
  },
  '1.3.3': {
    heading: 'Acrylic 1.3.3',
    title: 'Acrylic v1.3.3 is here!',
    subtitle: 'Polished glass notifications and a thoughtful rating prompt.',
    highlights: [
      {
        iconKey: 'sparkles',
        title: 'Refined release banner',
        description: 'Cleaner typography, monochrome icons, and smooth motion.',
      },
      {
        iconKey: 'sliders',
        title: 'Smarter viewport fit',
        description: 'Clears the left dock and mobile greeting on every screen.',
      },
      {
        iconKey: 'shield',
        title: 'Zero-nag review prompt',
        description: 'Syncs permanently across devices once rated or dismissed.',
      },
    ],
    items: [
      { icon: '✨', text: 'Refined release notification with monochrome icons and smoother motion' },
      { icon: '📐', text: 'Zero-overlap notification layout across desktop, tablet, and mobile' },
      { icon: '⭐', text: 'Organic review prompt after multi-signal engagement (12+ opens, 2+ days) or loyal usage' },
      { icon: '🔄', text: 'Cross-device permanent review state synced via browser profile' },
    ],
  },
};

/** Returns release notes for the given version, or null if none are defined. */
export function getReleaseNotes(version, notesMap = RELEASE_NOTES) {
  if (typeof version !== 'string' || !version.trim()) return null;
  return notesMap?.[version.trim()] || null;
}

/** Returns the best matching release notes for the current version (for What's New). */
export function getWhatsNewNotes(version, notesMap = RELEASE_NOTES) {
  const exact = getReleaseNotes(version, notesMap);
  if (exact) return exact;
  const versions = Object.keys(notesMap || {});
  const latest = versions[versions.length - 1];
  return latest ? notesMap[latest] : null;
}

/**
 * Resolves update-notification storage updates for chrome.runtime.onInstalled.
 * - Fresh install: marks current version seen and keeps update banner cleared.
 * - Upgrade: writes acrylicUpdateReady immediately unless already dismissed for currentVersion.
 * - Same-version reload: leaves existing storage state untouched.
 */
export function resolveInstalledUpdateState(details, currentVersion, storedState = {}, now = Date.now()) {
  const version = typeof currentVersion === 'string' ? currentVersion.trim() : '';
  if (!version) return null;

  const reason = details?.reason;
  const previousVersion = typeof details?.previousVersion === 'string' ? details.previousVersion.trim() : '';
  const dismissedVersion = typeof storedState?.acrylicUpdateDismissedVersion === 'string'
    ? storedState.acrylicUpdateDismissedVersion.trim()
    : null;

  if (reason === 'install') {
    return {
      acrylicUpdateReady: null,
      acrylicUpdateDismissedVersion: version,
    };
  }

  if (reason === 'update') {
    if (previousVersion && previousVersion === version) {
      return null;
    }
    if (dismissedVersion === version) {
      return { acrylicUpdateReady: null };
    }
    return {
      acrylicUpdateReady: {
        version,
        previousVersion: previousVersion || null,
        timestamp: now,
      },
    };
  }

  return null;
}

/**
 * Evaluates pending update-banner state safely without silently discarding valid upgrade state
 * when release notes are missing.
 */
export function evaluateUpdateBannerState({
  updateData,
  dismissedVersion,
  currentVersion,
  releaseNotes = RELEASE_NOTES,
} = {}) {
  const current = typeof currentVersion === 'string' ? currentVersion.trim() : '';
  const dismissed = typeof dismissedVersion === 'string' ? dismissedVersion.trim() : null;

  if (!updateData) {
    return { action: 'none' };
  }

  const pendingVersion = typeof updateData?.version === 'string' ? updateData.version.trim() : '';
  if (!pendingVersion) {
    return { action: 'clear-stale', reason: 'malformed' };
  }

  if (current && pendingVersion !== current) {
    return { action: 'clear-stale', reason: 'version-mismatch', pendingVersion };
  }

  if (dismissed && dismissed === pendingVersion) {
    return { action: 'clear-stale', reason: 'already-dismissed', pendingVersion };
  }

  const notes = getReleaseNotes(pendingVersion, releaseNotes);
  if (!notes) {
    return { action: 'preserve-missing', version: pendingVersion };
  }

  return { action: 'show', version: pendingVersion, notes };
}
