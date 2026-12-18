/*
 * Acrylic - New Tab
 * Copyright (C) 2026 Shreyash Gupta
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3.
 */

/* ============================================================
   ACRYLIC — modules/update-banner.js
   Compact glassmorphism release announcement connected to
   modules/release-notes.js and modules/whats-new.js.
   ============================================================ */

import { Store } from './storage.js';
import { safeInject } from './utils.js';
import { DOM } from './dom.js';
import { RELEASE_NOTES, evaluateUpdateBannerState } from './release-notes.js';
import { openWhatsNew as defaultOpenWhatsNew } from './whats-new.js';

const STYLE_ID = 'acrylic-update-banner-styles';
const BOOT_STAGGER_DELAY_MS = 2200;
const ENTER_ANIMATION_MS = 460;
const DISMISS_ANIMATION_MS = 220;
const LIVE_CLEAR_BUFFER_MS = 16;

const DEFAULT_RELEASE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>`;

const RELEASE_ICONS = {
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>`,
  notes: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
  backup: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  link: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
  palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="7.5" r="0.9" fill="currentColor" stroke="none"/><circle cx="16" cy="10.5" r="0.9" fill="currentColor" stroke="none"/><circle cx="14.5" cy="15" r="0.9" fill="currentColor" stroke="none"/><circle cx="9.5" cy="15" r="0.9" fill="currentColor" stroke="none"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
  zap: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  sparkles: DEFAULT_RELEASE_ICON,
};

function getReleaseIconSvg(iconKey) {
  if (typeof iconKey === 'string' && iconKey.trim() && iconKey.trim() in RELEASE_ICONS) {
    return RELEASE_ICONS[iconKey.trim()];
  }
  return DEFAULT_RELEASE_ICON;
}

let activeBannerEl = null;
let activeVersion = null;
let isDismissing = false;
let unsubscribeStore = null;
let keydownHandler = null;
let resizeHandler = null;
let bodyObserver = null;
let bootReady = false;
let bootTimer = 0;
let pendingRenderToken = 0;

function getCurrentManifestVersion(explicitVersion) {
  if (typeof explicitVersion === 'string' && explicitVersion.trim()) {
    return explicitVersion.trim();
  }
  if (typeof chrome !== 'undefined' && chrome.runtime?.getManifest) {
    return chrome.runtime.getManifest().version;
  }
  return '1.3.3';
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export function isFloatingCardSuppressed() {
  const body = document.body;
  if (!body) return false;
  if (body.classList.contains('is-settings-open')) return true;
  if (body.classList.contains('is-layout-editing')) return true;
  if (document.querySelector('.whats-new-overlay.is-open')) return true;
  if (document.querySelector('.confirm-dialog-overlay')) return true;
  if (document.querySelector('.manage-links-panel.open')) return true;
  if (document.querySelector('.welcome-card')) return true;
  if (window.innerWidth <= 640 && (
    document.querySelector('.tasks-panel.open') ||
    document.querySelector('#right-panel.open')
  )) {
    return true;
  }
  return false;
}

export function isBlockingOverlayOpen() {
  const body = document.body;
  if (!body) return false;
  if (body.classList.contains('zen-mode-active') || body.classList.contains('zen-mode-entering')) return true;
  if (body.classList.contains('is-settings-open') || body.classList.contains('is-layout-editing')) return true;
  return Boolean(
    document.querySelector(
      '.confirm-dialog-overlay, .whats-new-overlay.is-open, .modal-overlay, .manage-links-panel.open, .tasks-panel.open, #right-panel.open, #engine-picker.open'
    )
  );
}

export function rectsOverlap(a, b, padding = 10) {
  if (!a || !b || a.width === 0 || a.height === 0 || b.width === 0 || b.height === 0) return false;
  return !(
    a.right + padding <= b.left ||
    a.left >= b.right + padding ||
    a.bottom + padding <= b.top ||
    a.top >= b.bottom + padding
  );
}

export function getVisibleRect(el) {
  if (!(el instanceof HTMLElement)) return null;
  if (el.hidden || el.getAttribute('aria-hidden') === 'true') return null;
  const style = window.getComputedStyle?.(el);
  if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) return null;
  const rect = el.getBoundingClientRect?.();
  if (!rect || (rect.width === 0 && rect.height === 0)) return null;
  return rect;
}

/**
 * Repositions the compact notification cleanly around dock, clock, search, and corner controls
 * across desktop, tablet, and mobile viewports.
 */
export function positionFloatingCard(card, { maxWidth = 420, minWidth = 320 } = {}) {
  if (!(card instanceof HTMLElement) || !card.isConnected) return;

  card.style.left = '';
  card.style.right = '';
  card.style.top = '';
  card.style.bottom = '';
  card.style.width = '';

  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const margin = vw <= 640 ? 16 : 24;

  const dockRect = getVisibleRect(document.getElementById('left-dock'));
  const clockRect = getVisibleRect(document.getElementById('clock-zone'));
  const middleRect = getVisibleRect(document.getElementById('middle-zone'));

  if (vw <= 640) {
    const topPos = clockRect ? Math.max(16, Math.round(clockRect.bottom + 10)) : 120;
    const leftPos = dockRect ? Math.round(dockRect.right + 10) : margin;
    const availWidth = vw - leftPos - margin;

    if (availWidth >= 240) {
      card.style.left = `${leftPos}px`;
      card.style.right = `${margin}px`;
      card.style.width = `${Math.min(340, availWidth)}px`;
    } else {
      card.style.left = `${margin}px`;
      card.style.right = `${margin}px`;
      card.style.width = 'auto';
    }
    card.style.top = `${topPos}px`;
    card.style.bottom = 'auto';

    // Ensure card stays clear of middle-zone on mobile viewports
    const bannerRect = card.getBoundingClientRect?.();
    if (bannerRect && middleRect && rectsOverlap(bannerRect, middleRect, 6)) {
      const minTop = clockRect ? Math.round(clockRect.bottom + 6) : 12;
      const maxTop = Math.round(middleRect.top - bannerRect.height - 6);
      if (maxTop >= minTop) {
        card.style.top = `${maxTop}px`;
      } else {
        const bottomObstacles = [
          getVisibleRect(document.getElementById('quicklinks-zone')),
          getVisibleRect(document.getElementById('bottom-left-controls')),
          getVisibleRect(document.getElementById('bottom-right-controls')),
        ].filter(Boolean);
        let bottomLimit = vh - margin;
        for (const obs of bottomObstacles) {
          bottomLimit = Math.min(bottomLimit, Math.round(obs.top - 8));
        }
        const belowMiddleTop = Math.round(middleRect.bottom + 8);
        const bottomSafeTop = Math.round(bottomLimit - bannerRect.height);
        if (bottomSafeTop >= belowMiddleTop) {
          card.style.top = `${bottomSafeTop}px`;
        } else {
          const bottomOffset = Math.max(margin, vh - bottomLimit);
          card.style.top = 'auto';
          card.style.bottom = `${bottomOffset}px`;
        }
      }
    }
    return;
  }

  const desktopWidth = Math.min(maxWidth, Math.max(280, vw - margin * 2));
  card.style.width = `${desktopWidth}px`;
  card.style.top = `${margin}px`;
  card.style.left = `${margin}px`;

  const bannerRect = card.getBoundingClientRect?.();
  if (!bannerRect) return;

  // If left dock extends near top-left, shift right of dock when clock allows
  if (dockRect && rectsOverlap(bannerRect, dockRect, 8)) {
    const nextLeft = Math.round(dockRect.right + 12);
    const maxWidthBeforeClock = clockRect
      ? Math.floor(clockRect.left - 8 - nextLeft)
      : (vw - nextLeft - margin);
    const maxWidthInViewport = vw - nextLeft - margin;
    const allowedWidth = Math.min(desktopWidth, maxWidthBeforeClock, maxWidthInViewport);

    if (allowedWidth >= minWidth) {
      card.style.left = `${nextLeft}px`;
      card.style.width = `${allowedWidth}px`;
    } else if (clockRect) {
      const belowClockTop = Math.round(clockRect.bottom + 12);
      const fitsAboveMiddle = !middleRect || (belowClockTop + bannerRect.height + 12 <= middleRect.top);
      if (fitsAboveMiddle && belowClockTop + bannerRect.height + margin <= vh) {
        card.style.top = `${belowClockTop}px`;
        if (dockRect && nextLeft + desktopWidth + margin <= vw) {
          card.style.left = `${nextLeft}px`;
        }
      }
    }
  } else if (clockRect && rectsOverlap(bannerRect, clockRect, 12)) {
    // Tablet widths (641px-960px) where top-left horizontal card nears centered clock
    const belowClockTop = Math.round(clockRect.bottom + 12);
    const leftPos = dockRect ? Math.round(dockRect.right + 12) : margin;
    const tabletWidth = Math.min(desktopWidth, Math.max(280, vw - leftPos - margin));
    card.style.width = `${tabletWidth}px`;
    if (leftPos + tabletWidth + margin <= vw) {
      card.style.left = `${leftPos}px`;
    }
    card.style.top = `${belowClockTop}px`;
  }
}

function positionBanner(card) {
  positionFloatingCard(card, { maxWidth: 420, minWidth: 320 });
}

let suppressionRaf = 0;

function syncSuppression() {
  if (!activeBannerEl || isDismissing) return;
  const suppressed = isFloatingCardSuppressed();
  activeBannerEl.classList.toggle('is-suppressed', suppressed);
  activeBannerEl.setAttribute('aria-hidden', String(suppressed));
}

function scheduleSuppressionSync() {
  if (suppressionRaf) return;
  suppressionRaf = requestAnimationFrame(() => {
    suppressionRaf = 0;
    syncSuppression();
  });
}

function detachGlobalListeners() {
  if (suppressionRaf) {
    cancelAnimationFrame(suppressionRaf);
    suppressionRaf = 0;
  }
  if (keydownHandler) {
    document.removeEventListener('keydown', keydownHandler);
    keydownHandler = null;
  }
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
  }
  if (bodyObserver) {
    bodyObserver.disconnect();
    bodyObserver = null;
  }
}

function removeBannerNode(card) {
  detachGlobalListeners();
  if (card?.parentNode) {
    card.remove();
  }
  if (activeBannerEl === card) {
    activeBannerEl = null;
    activeVersion = null;
    isDismissing = false;
  }
}

function playDismissAndRemove(card) {
  if (!card || isDismissing) return;
  isDismissing = true;
  card.setAttribute('aria-hidden', 'true');
  card.querySelectorAll('button').forEach((btn) => {
    btn.disabled = true;
  });

  if (prefersReducedMotion() || card.classList.contains('is-suppressed')) {
    removeBannerNode(card);
    return;
  }

  card.classList.add('dismissing');
  let removed = false;
  const cleanup = (event) => {
    if (event && event.target !== card) return;
    if (removed) return;
    removed = true;
    removeBannerNode(card);
  };
  card.addEventListener('animationend', cleanup);
  setTimeout(() => cleanup(), DISMISS_ANIMATION_MS + 40);
}

// ─── Scoped Styles ──────────────────────────────────────────

export function getUpdateBannerStyles() {
  return `
    #update-banner-mount {
      position: fixed;
      inset: 0;
      z-index: 55;
      pointer-events: none;
    }

    .update-banner {
      position: fixed;
      top: 24px;
      left: 24px;
      z-index: 55;
      width: min(420px, calc(100vw - 48px));
      padding: 15px 18px 14px;
      pointer-events: auto;
      background: var(--glass-bg, rgba(0, 0, 0, 0.15));
      backdrop-filter: blur(var(--glass-blur, 40px)) saturate(1.5);
      -webkit-backdrop-filter: blur(var(--glass-blur, 40px)) saturate(1.5);
      border: 1px solid;
      border-color: rgba(255, 255, 255, 0.22) rgba(255, 255, 255, 0.06) rgba(255, 255, 255, 0.06) rgba(255, 255, 255, 0.22);
      border-radius: 18px;
      box-shadow:
        var(--glass-shadow-lg, 0 24px 64px rgba(0, 0, 0, 0.36)),
        var(--glass-inset, inset 0 1px 0 rgba(255, 255, 255, 0.15));
      color: var(--text-primary, rgba(255, 255, 255, 0.92));
      font-family: var(--font-ui, 'Poppins', sans-serif);
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
      will-change: opacity, transform;
      transition:
        opacity 200ms cubic-bezier(0.4, 0, 0.2, 1),
        transform 200ms cubic-bezier(0.4, 0, 0.2, 1);
      animation: update-banner-in ${ENTER_ANIMATION_MS}ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .update-banner.is-suppressed {
      opacity: 0;
      transform: translate3d(0, 4px, 0) scale(0.985);
      pointer-events: none;
    }

    @keyframes update-banner-in {
      from {
        opacity: 0;
        transform: translate3d(0, 10px, 0) scale(0.985);
      }
      to {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
      }
    }

    .update-banner.dismissing {
      pointer-events: none;
      animation: update-banner-out ${DISMISS_ANIMATION_MS}ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    @keyframes update-banner-out {
      from {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
      }
      to {
        opacity: 0;
        transform: translate3d(0, -8px, 0) scale(0.982);
      }
    }

    /* ── Header ──────────────────────────────────────────── */
    .update-banner-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 3px;
    }

    .update-banner-title {
      font-size: 1.04rem;
      font-weight: 600;
      letter-spacing: -0.015em;
      line-height: 1.25;
      color: var(--text-primary, rgba(255, 255, 255, 0.94));
      margin: 0;
      min-width: 0;
    }

    .update-banner-close {
      width: 32px;
      height: 32px;
      min-width: 32px;
      min-height: 32px;
      margin: -4px -6px -4px 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-muted, rgba(255, 255, 255, 0.55));
      cursor: pointer;
      border-radius: 50%;
      flex-shrink: 0;
      transition: background 160ms ease, color 160ms ease, border-color 160ms ease;
    }

    .update-banner-close svg {
      width: 14px;
      height: 14px;
    }

    .update-banner-close:hover {
      color: var(--text-primary, rgba(255, 255, 255, 0.92));
      background: rgba(255, 255, 255, 0.10);
      border-color: rgba(255, 255, 255, 0.14);
    }

    .update-banner-subtitle {
      font-size: 0.77rem;
      line-height: 1.42;
      color: var(--text-muted, rgba(255, 255, 255, 0.58));
      margin: 0 0 9px 0;
    }

    /* ── Feature highlights ──────────────────────────────── */
    .update-banner-items {
      list-style: none;
      display: flex;
      flex-direction: column;
      margin: 0 0 10px 0;
      padding: 0;
    }

    .update-banner-item {
      display: flex;
      align-items: flex-start;
      gap: 11px;
      padding: 7px 2px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      opacity: 1;
      transform: translate3d(0, 0, 0);
      animation: update-item-in 340ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .update-banner-item:first-child {
      padding-top: 3px;
    }

    .update-banner-item:last-child {
      border-bottom: none;
      padding-bottom: 2px;
    }

    .update-banner-item:nth-child(1) { animation-delay: 50ms; }
    .update-banner-item:nth-child(2) { animation-delay: 95ms; }
    .update-banner-item:nth-child(3) { animation-delay: 140ms; }

    @keyframes update-item-in {
      from {
        opacity: 0;
        transform: translate3d(0, 4px, 0);
      }
      to {
        opacity: 1;
        transform: translate3d(0, 0, 0);
      }
    }

    .update-banner-item-icon {
      width: 18px;
      height: 18px;
      margin-top: 1px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: var(--text-secondary, rgba(255, 255, 255, 0.74));
    }

    .update-banner-item-icon svg {
      width: 16px;
      height: 16px;
      display: block;
    }

    .update-banner-item-icon.is-legacy-icon {
      font-size: 0.88rem;
      line-height: 1.2;
    }

    .update-banner-item-content {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }

    .update-banner-item-title {
      font-size: 0.79rem;
      font-weight: 600;
      line-height: 1.3;
      color: var(--text-primary, rgba(255, 255, 255, 0.92));
    }

    .update-banner-item-desc {
      font-size: 0.73rem;
      font-weight: 400;
      line-height: 1.38;
      color: var(--text-muted, rgba(255, 255, 255, 0.6));
    }

    .update-banner-item-text {
      font-size: 0.76rem;
      font-weight: 500;
      line-height: 1.38;
      color: var(--text-secondary, rgba(255, 255, 255, 0.84));
    }

    /* ── Actions ─────────────────────────────────────────── */
    .update-banner-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 0;
    }

    .update-banner-btn {
      flex: 0 0 auto;
      min-height: 32px;
      padding: 6px 14px;
      border-radius: 10px;
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition:
        background 160ms ease,
        border-color 160ms ease,
        color 160ms ease,
        transform 160ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .update-banner-btn-dismiss {
      padding: 6px 12px;
      background: transparent;
      border: 1px solid transparent;
      color: var(--text-muted, rgba(255, 255, 255, 0.62));
    }

    .update-banner-btn-dismiss:hover {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.10);
      color: var(--text-primary, rgba(255, 255, 255, 0.92));
    }

    .update-banner-btn-primary {
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.20);
      color: var(--text-primary, rgba(255, 255, 255, 0.95));
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }

    .update-banner-btn-primary svg {
      width: 13px;
      height: 13px;
      flex-shrink: 0;
    }

    .update-banner-btn-primary:hover {
      background: rgba(255, 255, 255, 0.19);
      border-color: rgba(255, 255, 255, 0.30);
    }

    .update-banner-btn:active {
      transform: scale(0.97);
    }

    .update-banner-close:focus-visible,
    .update-banner-btn:focus-visible {
      outline: 2px solid rgba(147, 197, 253, 0.92);
      outline-offset: 2px;
      box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.2);
    }

    .update-banner-sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    /* ── Bright wallpaper adaptation ─────────────────────── */
    #app-body.bg-bright .update-banner {
      background: rgba(255, 255, 255, 0.62);
      border-color: rgba(15, 23, 42, 0.14);
      box-shadow:
        0 20px 52px rgba(15, 23, 42, 0.16),
        inset 0 1px 0 rgba(255, 255, 255, 0.72);
    }

    #app-body.bg-bright .update-banner-close:hover {
      background: rgba(15, 23, 42, 0.08);
      border-color: rgba(15, 23, 42, 0.12);
    }

    #app-body.bg-bright .update-banner-item {
      border-bottom-color: rgba(15, 23, 42, 0.09);
    }

    #app-body.bg-bright .update-banner-item-icon {
      color: rgba(15, 23, 42, 0.72);
    }

    #app-body.bg-bright .update-banner-btn-dismiss {
      background: transparent;
      border-color: transparent;
      color: rgba(15, 23, 42, 0.66);
    }

    #app-body.bg-bright .update-banner-btn-dismiss:hover {
      background: rgba(15, 23, 42, 0.07);
      border-color: rgba(15, 23, 42, 0.12);
      color: rgba(15, 23, 42, 0.92);
    }

    #app-body.bg-bright .update-banner-btn-primary {
      background: rgba(15, 23, 42, 0.11);
      border-color: rgba(15, 23, 42, 0.20);
      color: rgba(15, 23, 42, 0.94);
      box-shadow: none;
    }

    #app-body.bg-bright .update-banner-btn-primary:hover {
      background: rgba(15, 23, 42, 0.17);
      border-color: rgba(15, 23, 42, 0.28);
    }

    @media (max-width: 640px) {
      .update-banner {
        padding: 11px 13px 10px;
        border-radius: 16px;
      }

      .update-banner-header {
        margin-bottom: 2px;
      }

      .update-banner-title {
        font-size: 0.94rem;
      }

      .update-banner-subtitle {
        font-size: 0.7rem;
        line-height: 1.35;
        margin-bottom: 6px;
      }

      .update-banner-items {
        margin-bottom: 7px;
      }

      .update-banner-item {
        padding: 5px 1px;
        gap: 8px;
      }

      .update-banner-item-title {
        font-size: 0.73rem;
      }

      .update-banner-item-desc {
        font-size: 0.68rem;
        display: -webkit-box;
        -webkit-line-clamp: 1;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .update-banner-item-text {
        font-size: 0.68rem;
      }

      .update-banner-btn {
        min-height: 32px;
        padding: 5px 12px;
        font-size: 0.73rem;
        border-radius: 9px;
      }

      .update-banner-btn-primary {
        flex: 1;
      }
    }

    @media (max-width: 400px) {
      .update-banner {
        padding: 10px 12px 9px;
      }

      .update-banner-subtitle {
        font-size: 0.67rem;
        margin-bottom: 5px;
      }

      .update-banner-item {
        padding: 4px 1px;
        gap: 8px;
      }

      .update-banner-btn {
        min-height: 30px;
        padding: 4px 10px;
        font-size: 0.7rem;
      }
    }

    @media (prefers-reduced-transparency: reduce) {
      .update-banner {
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        background: var(--glass-bg, rgba(20, 20, 30, 0.94));
      }

      #app-body.bg-bright .update-banner {
        background: rgba(245, 245, 245, 0.94);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .update-banner,
      .update-banner-item,
      .update-banner-btn,
      .update-banner-close {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
        filter: none !important;
      }

      .update-banner.is-suppressed {
        opacity: 0 !important;
      }
    }
  `;
}

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = getUpdateBannerStyles();
  document.head.appendChild(style);
}

// ─── DOM Builder ────────────────────────────────────────────

function buildBannerCard(version, notes, { onDismiss, onWhatsNew }) {
  const card = document.createElement('section');
  card.className = 'update-banner';
  card.setAttribute('role', 'region');
  card.setAttribute('aria-labelledby', 'update-banner-title');
  card.setAttribute('aria-describedby', 'update-banner-subtitle');

  const liveRegion = document.createElement('div');
  liveRegion.className = 'update-banner-sr-only';
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('role', 'status');

  // ── Header: release heading + close ─────────────────────
  const headerRow = document.createElement('div');
  headerRow.className = 'update-banner-header';

  const title = document.createElement('h2');
  title.id = 'update-banner-title';
  title.className = 'update-banner-title';
  title.textContent = notes.heading || notes.title || `Acrylic ${version}`;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'update-banner-close';
  closeBtn.setAttribute('aria-label', 'Dismiss update notification');
  safeInject(
    closeBtn,
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
  );
  closeBtn.addEventListener('click', () => onDismiss());

  headerRow.append(title, closeBtn);

  const subtitle = document.createElement('p');
  subtitle.id = 'update-banner-subtitle';
  subtitle.className = 'update-banner-subtitle';
  subtitle.textContent = notes.subtitle || "Here's what's improved in your latest update.";

  // ── Highlights list (up to 3 clean feature rows) ────────
  const itemsList = document.createElement('ul');
  itemsList.className = 'update-banner-items';

  const highlights = (Array.isArray(notes.highlights) && notes.highlights.length > 0
    ? notes.highlights
    : notes.items || []
  ).slice(0, 3);

  highlights.forEach((item) => {
    const row = document.createElement('li');
    row.className = 'update-banner-item';

    const iconEl = document.createElement('span');
    iconEl.className = 'update-banner-item-icon';
    iconEl.setAttribute('aria-hidden', 'true');

    if (typeof item?.iconKey === 'string' && item.iconKey.trim()) {
      safeInject(iconEl, getReleaseIconSvg(item.iconKey));
    } else if (typeof item?.icon === 'string' && item.icon.trim()) {
      iconEl.classList.add('is-legacy-icon');
      iconEl.textContent = item.icon;
    } else {
      safeInject(iconEl, DEFAULT_RELEASE_ICON);
    }

    if (typeof item?.title === 'string' && item.title.trim()) {
      const contentEl = document.createElement('div');
      contentEl.className = 'update-banner-item-content';

      const itemTitleEl = document.createElement('span');
      itemTitleEl.className = 'update-banner-item-title';
      itemTitleEl.textContent = item.title;
      contentEl.appendChild(itemTitleEl);

      if (typeof item.description === 'string' && item.description.trim()) {
        const itemDescEl = document.createElement('span');
        itemDescEl.className = 'update-banner-item-desc';
        itemDescEl.textContent = item.description;
        contentEl.appendChild(itemDescEl);
      }

      row.append(iconEl, contentEl);
    } else {
      const textEl = document.createElement('span');
      textEl.className = 'update-banner-item-text';
      textEl.textContent = item?.text || item?.description || '';
      row.append(iconEl, textEl);
    }

    itemsList.appendChild(row);
  });

  // ── Action row ──────────────────────────────────────────
  const actions = document.createElement('div');
  actions.className = 'update-banner-actions';

  const dismissBtn = document.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.className = 'update-banner-btn update-banner-btn-dismiss';
  dismissBtn.textContent = 'Dismiss';
  dismissBtn.addEventListener('click', () => onDismiss());

  const whatsNewBtn = document.createElement('button');
  whatsNewBtn.type = 'button';
  whatsNewBtn.className = 'update-banner-btn update-banner-btn-primary';
  safeInject(
    whatsNewBtn,
    `<span>What's New</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`
  );
  whatsNewBtn.addEventListener('click', () => onWhatsNew(whatsNewBtn));

  actions.append(dismissBtn, whatsNewBtn);

  card.append(liveRegion, headerRow, subtitle, itemsList, actions);

  setTimeout(() => {
    if (liveRegion.isConnected) {
      liveRegion.textContent = `${title.textContent} ${subtitle.textContent}`;
    }
  }, LIVE_CLEAR_BUFFER_MS);

  return card;
}

// ─── Public API ─────────────────────────────────────────────

export function resetUpdateBannerStateForTest() {
  if (bootTimer) {
    clearTimeout(bootTimer);
    bootTimer = 0;
  }
  bootReady = false;
  pendingRenderToken++;
  if (unsubscribeStore) {
    unsubscribeStore();
    unsubscribeStore = null;
  }
  if (activeBannerEl) {
    removeBannerNode(activeBannerEl);
  } else {
    detachGlobalListeners();
  }
}

export async function initUpdateBanner(options = {}) {
  const store = options.store || Store;
  const currentVersion = getCurrentManifestVersion(options.currentVersion);
  const releaseNotes = options.releaseNotes || RELEASE_NOTES;
  const openWhatsNewFn = options.openWhatsNew || defaultOpenWhatsNew;
  const bootDelayMs = Number.isFinite(options.bootDelayMs) ? options.bootDelayMs : BOOT_STAGGER_DELAY_MS;

  let disposed = false;

  const waitForBootStagger = async () => {
    if (bootReady || bootDelayMs <= 0) {
      bootReady = true;
      return;
    }
    await new Promise((resolve) => {
      bootTimer = setTimeout(() => {
        bootTimer = 0;
        bootReady = true;
        resolve();
      }, bootDelayMs);
    });
  };

  const persistDismiss = async (versionToDismiss) => {
    const dismissedAt = Date.now();
    const payload = {
      acrylicUpdateReady: null,
      acrylicUpdateDismissedVersion: versionToDismiss,
      acrylicLastUpdateBannerDismissedAt: dismissedAt,
    };
    if (typeof store.setMany === 'function') {
      await store.setMany(payload);
    } else {
      await store.set('acrylicUpdateReady', null);
      await store.set('acrylicUpdateDismissedVersion', versionToDismiss);
      await store.set('acrylicLastUpdateBannerDismissedAt', dismissedAt);
    }
  };

  const clearStaleIfUnchanged = async (expectedVersion) => {
    const fresh = await store.get('acrylicUpdateReady');
    if (!fresh) return;
    const freshVersion = typeof fresh?.version === 'string' ? fresh.version.trim() : '';
    if (expectedVersion === undefined && !freshVersion) {
      await store.set('acrylicUpdateReady', null);
      return;
    }
    if (freshVersion === expectedVersion) {
      await store.set('acrylicUpdateReady', null);
    }
  };

  const dismissBanner = async ({ persist = true } = {}) => {
    if (isDismissing) return;
    const card = activeBannerEl;
    const versionToDismiss = activeVersion || currentVersion;
    if (card) {
      playDismissAndRemove(card);
    }
    if (persist) {
      await persistDismiss(versionToDismiss);
    }
  };

  const showBanner = async (version, notes) => {
    const token = ++pendingRenderToken;
    await waitForBootStagger();
    if (disposed || token !== pendingRenderToken) return;
    if (activeBannerEl || document.querySelector('.update-banner')) return;

    // Re-verify storage in case another tab dismissed while waiting for boot stagger
    const [latestUpdate, latestDismissed] = await Promise.all([
      store.get('acrylicUpdateReady'),
      store.get('acrylicUpdateDismissedVersion'),
    ]);
    if (disposed || token !== pendingRenderToken) return;
    const recheck = evaluateUpdateBannerState({
      updateData: latestUpdate,
      dismissedVersion: latestDismissed,
      currentVersion,
      releaseNotes,
    });
    if (recheck.action !== 'show') {
      if (recheck.action === 'clear-stale') {
        await clearStaleIfUnchanged(recheck.pendingVersion);
      }
      return;
    }

    injectStyles();
    isDismissing = false;
    activeVersion = version;

    const card = buildBannerCard(version, notes, {
      onDismiss: () => dismissBanner({ persist: true }),
      onWhatsNew: async (triggerBtn) => {
        await dismissBanner({ persist: true });
        openWhatsNewFn({ version, triggerEl: triggerBtn });
      },
    });

    const mount = DOM.updateBannerMount || document.body;
    mount.appendChild(card);
    activeBannerEl = card;

    positionBanner(card);
    syncSuppression();

    keydownHandler = (e) => {
      if (e.key !== 'Escape') return;
      if (!activeBannerEl || isDismissing) return;
      const focusInsideBanner = activeBannerEl.contains(document.activeElement);
      if (!focusInsideBanner && (activeBannerEl.classList.contains('is-suppressed') || isBlockingOverlayOpen())) {
        return;
      }
      if (document.querySelector('.confirm-dialog-overlay, .whats-new-overlay.is-open, .modal-overlay.is-open')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      dismissBanner({ persist: true });
    };
    document.addEventListener('keydown', keydownHandler);

    resizeHandler = () => positionBanner(card);
    window.addEventListener('resize', resizeHandler);

    if (typeof MutationObserver === 'function' && document.body) {
      bodyObserver = new MutationObserver(() => scheduleSuppressionSync());
      bodyObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class'],
        childList: true,
        subtree: true,
      });
    }
  };

  const evaluateAndApply = async (overrideUpdateData, overrideDismissedVersion) => {
    const hasUpdateOverride = overrideUpdateData !== undefined;
    const hasDismissedOverride = overrideDismissedVersion !== undefined;

    const [updateData, dismissedVersion] = await Promise.all([
      hasUpdateOverride ? overrideUpdateData : store.get('acrylicUpdateReady'),
      hasDismissedOverride ? overrideDismissedVersion : store.get('acrylicUpdateDismissedVersion'),
    ]);
    if (disposed) return;

    const decision = evaluateUpdateBannerState({
      updateData,
      dismissedVersion,
      currentVersion,
      releaseNotes,
    });

    if (decision.action === 'show') {
      await showBanner(decision.version, decision.notes);
      return;
    }

    pendingRenderToken++;

    if (decision.action === 'clear-stale') {
      if (activeBannerEl) {
        playDismissAndRemove(activeBannerEl);
      }
      await clearStaleIfUnchanged(decision.pendingVersion);
      return;
    }

    if (decision.action === 'none' && activeBannerEl) {
      playDismissAndRemove(activeBannerEl);
    }
  };

  if (!unsubscribeStore && typeof store.onChange === 'function') {
    unsubscribeStore = store.onChange((changes) => {
      const hasUpdateChange = 'acrylicUpdateReady' in changes;
      const hasDismissedChange = 'acrylicUpdateDismissedVersion' in changes;
      if (!hasUpdateChange && !hasDismissedChange) return;

      if (
        (hasUpdateChange && !changes.acrylicUpdateReady) ||
        (hasDismissedChange && changes.acrylicUpdateDismissedVersion === currentVersion)
      ) {
        pendingRenderToken++;
        if (activeBannerEl) {
          playDismissAndRemove(activeBannerEl);
        }
        return;
      }

      evaluateAndApply(
        hasUpdateChange ? changes.acrylicUpdateReady : undefined,
        hasDismissedChange ? changes.acrylicUpdateDismissedVersion : undefined
      ).catch(() => {});
    });
  }

  await evaluateAndApply();

  return () => {
    disposed = true;
    if (bootTimer) {
      clearTimeout(bootTimer);
      bootTimer = 0;
    }
    if (unsubscribeStore) {
      unsubscribeStore();
      unsubscribeStore = null;
    }
    if (activeBannerEl) {
      removeBannerNode(activeBannerEl);
    }
  };
}
