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
const ENTER_ANIMATION_MS = 500;
const DISMISS_ANIMATION_MS = 300;
const LIVE_CLEAR_BUFFER_MS = 16;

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
  return '1.3.2';
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function isSuppressionActive() {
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

function isBlockingOverlayOpen() {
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

function rectsOverlap(a, b, padding = 10) {
  if (!a || !b || a.width === 0 || a.height === 0 || b.width === 0 || b.height === 0) return false;
  return !(
    a.right + padding <= b.left ||
    a.left >= b.right + padding ||
    a.bottom + padding <= b.top ||
    a.top >= b.bottom + padding
  );
}

function getVisibleRect(el) {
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
function positionBanner(card) {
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

    // Ensure card stays between clock-zone and middle-zone on mobile viewports
    const bannerRect = card.getBoundingClientRect?.();
    if (bannerRect && middleRect && rectsOverlap(bannerRect, middleRect, 6)) {
      const minTop = clockRect ? Math.round(clockRect.bottom + 6) : 12;
      const maxTop = Math.round(middleRect.top - bannerRect.height - 6);
      const shiftedTop = Math.max(minTop, maxTop);
      card.style.top = `${shiftedTop}px`;
    }
    return;
  }

  const desktopWidth = Math.min(420, Math.max(280, vw - margin * 2));
  card.style.width = `${desktopWidth}px`;
  card.style.top = `${margin}px`;
  card.style.left = `${margin}px`;

  const bannerRect = card.getBoundingClientRect?.();
  if (!bannerRect) return;

  // If left dock extends near top-left, shift right of dock when clock allows
  if (dockRect && rectsOverlap(bannerRect, dockRect, 8)) {
    const nextLeft = Math.round(dockRect.right + 12);
    const fitsBeforeClock = !clockRect || (nextLeft + desktopWidth + 8 <= clockRect.left);
    if (fitsBeforeClock && nextLeft + desktopWidth + margin <= vw) {
      card.style.left = `${nextLeft}px`;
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

let suppressionRaf = 0;

function syncSuppression() {
  if (!activeBannerEl || isDismissing) return;
  const suppressed = isSuppressionActive();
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

  if (prefersReducedMotion()) {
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
      transform: translateY(0) scale(1);
      will-change: opacity, transform;
      transition:
        opacity 240ms cubic-bezier(0.22, 1, 0.36, 1),
        transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
      animation: update-banner-in ${ENTER_ANIMATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    .update-banner.is-suppressed {
      opacity: 0;
      transform: translateY(6px) scale(0.985);
      pointer-events: none;
    }

    @keyframes update-banner-in {
      from {
        opacity: 0;
        transform: translateY(12px) scale(0.982);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .update-banner.dismissing {
      pointer-events: none;
      animation: update-banner-out ${DISMISS_ANIMATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    @keyframes update-banner-out {
      from {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
      to {
        opacity: 0;
        transform: translateY(6px) scale(0.982);
      }
    }

    /* ── Header / Eyebrow ────────────────────────────────── */
    .update-banner-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }

    .update-banner-eyebrow-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .update-banner-accent {
      width: 24px;
      height: 24px;
      border-radius: 8px;
      background: rgba(251, 191, 36, 0.14);
      border: 1px solid rgba(251, 191, 36, 0.26);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: #fbbf24;
    }

    .update-banner-accent svg {
      width: 13px;
      height: 13px;
    }

    .update-banner-eyebrow {
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.03em;
      color: var(--text-secondary, rgba(255, 255, 255, 0.75));
      white-space: nowrap;
    }

    .update-banner-badge {
      font-size: 0.62rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: rgba(251, 191, 36, 0.95);
      background: rgba(251, 191, 36, 0.12);
      border: 1px solid rgba(251, 191, 36, 0.24);
      border-radius: 999px;
      padding: 2px 7px;
      line-height: 1.3;
      flex-shrink: 0;
    }

    .update-banner-close {
      width: 32px;
      height: 32px;
      min-width: 32px;
      min-height: 32px;
      margin: -4px -4px -4px 0;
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
      width: 13px;
      height: 13px;
    }

    .update-banner-close:hover {
      color: var(--text-primary, rgba(255, 255, 255, 0.92));
      background: rgba(255, 255, 255, 0.10);
      border-color: rgba(255, 255, 255, 0.14);
    }

    /* ── Title & Subtitle ────────────────────────────────── */
    .update-banner-title {
      font-size: 0.98rem;
      font-weight: 700;
      line-height: 1.25;
      color: var(--text-primary, rgba(255, 255, 255, 0.92));
      margin-bottom: 2px;
    }

    .update-banner-subtitle {
      font-size: 0.74rem;
      line-height: 1.38;
      color: var(--text-muted, rgba(255, 255, 255, 0.58));
      margin-bottom: 10px;
    }

    /* ── Feature highlights ──────────────────────────────── */
    .update-banner-items {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 5px;
      margin: 0 0 11px 0;
      padding: 0;
    }

    .update-banner-item {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 6px 11px;
      background: var(--glass-subtle, rgba(255, 255, 255, 0.04));
      border: 1px solid;
      border-color: rgba(255, 255, 255, 0.11) rgba(255, 255, 255, 0.04) rgba(255, 255, 255, 0.04) rgba(255, 255, 255, 0.11);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
      border-radius: 10px;
      font-size: 0.745rem;
      line-height: 1.3;
      color: var(--text-secondary, rgba(255, 255, 255, 0.82));
      opacity: 1;
      transform: translateY(0);
      animation: update-item-in 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    .update-banner-item:nth-child(1) { animation-delay: 60ms; }
    .update-banner-item:nth-child(2) { animation-delay: 110ms; }
    .update-banner-item:nth-child(3) { animation-delay: 160ms; }

    @keyframes update-item-in {
      from {
        opacity: 0;
        transform: translateY(5px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .update-banner-item-icon {
      font-size: 0.85rem;
      flex-shrink: 0;
      width: 18px;
      text-align: center;
      line-height: 1;
    }

    /* ── Actions ─────────────────────────────────────────── */
    .update-banner-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
    }

    .update-banner-btn {
      flex: 0 0 auto;
      min-height: 34px;
      padding: 7px 16px;
      border-radius: 11px;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition:
        background 180ms ease,
        border-color 180ms ease,
        transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .update-banner-btn-dismiss {
      padding: 7px 15px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: var(--text-secondary, rgba(255, 255, 255, 0.75));
    }

    .update-banner-btn-dismiss:hover {
      background: rgba(255, 255, 255, 0.11);
      color: var(--text-primary, rgba(255, 255, 255, 0.92));
    }

    .update-banner-btn-primary {
      min-width: 148px;
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.22);
      color: var(--text-primary, rgba(255, 255, 255, 0.95));
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
    }

    .update-banner-btn-primary:hover {
      background: rgba(255, 255, 255, 0.21);
      border-color: rgba(255, 255, 255, 0.32);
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

    #app-body.bg-bright .update-banner-item {
      background: rgba(15, 23, 42, 0.05);
      border-color: rgba(15, 23, 42, 0.09);
      box-shadow: none;
    }

    #app-body.bg-bright .update-banner-btn-dismiss {
      background: rgba(15, 23, 42, 0.06);
      border-color: rgba(15, 23, 42, 0.12);
    }

    #app-body.bg-bright .update-banner-btn-primary {
      background: rgba(15, 23, 42, 0.12);
      border-color: rgba(15, 23, 42, 0.20);
      box-shadow: none;
    }

    #app-body.bg-bright .update-banner-badge,
    #app-body.bg-bright .update-banner-accent {
      color: #b45309;
      background: rgba(217, 119, 6, 0.12);
      border-color: rgba(217, 119, 6, 0.28);
    }

    @media (max-width: 640px) {
      .update-banner {
        padding: 12px 13px 11px;
        border-radius: 16px;
      }

      .update-banner-top {
        margin-bottom: 5px;
      }

      .update-banner-title {
        font-size: 0.88rem;
        margin-bottom: 2px;
      }

      .update-banner-subtitle {
        font-size: 0.68rem;
        margin-bottom: 7px;
      }

      .update-banner-items {
        gap: 4px;
        margin-bottom: 8px;
      }

      .update-banner-item {
        padding: 5px 8px;
        font-size: 0.68rem;
        border-radius: 8px;
        gap: 6px;
      }

      .update-banner-btn {
        flex: 1;
        min-height: 32px;
        padding: 5px 10px;
        font-size: 0.73rem;
        border-radius: 9px;
      }

      .update-banner-btn-dismiss {
        flex: 0 0 auto;
      }

      .update-banner-btn-primary {
        min-width: 0;
      }
    }

    @media (max-width: 400px) {
      .update-banner {
        padding: 10px 11px 9px;
      }

      .update-banner-subtitle {
        font-size: 0.64rem;
        margin-bottom: 6px;
      }

      .update-banner-item {
        padding: 4px 7px;
        font-size: 0.64rem;
      }

      .update-banner-btn {
        min-height: 30px;
        padding: 4px 9px;
        font-size: 0.7rem;
      }
    }

    @media (prefers-reduced-transparency: reduce) {
      .update-banner {
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        background: var(--glass-bg, rgba(20, 20, 30, 0.94));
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

  // ── Top row: icon + eyebrow + New badge + close ─────────
  const topRow = document.createElement('div');
  topRow.className = 'update-banner-top';

  const eyebrowWrap = document.createElement('div');
  eyebrowWrap.className = 'update-banner-eyebrow-wrap';

  const accent = document.createElement('div');
  accent.className = 'update-banner-accent';
  safeInject(
    accent,
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
  );

  const eyebrow = document.createElement('span');
  eyebrow.className = 'update-banner-eyebrow';
  eyebrow.textContent = 'Acrylic Updated';

  const badge = document.createElement('span');
  badge.className = 'update-banner-badge';
  badge.textContent = 'New';

  eyebrowWrap.append(accent, eyebrow, badge);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'update-banner-close';
  closeBtn.setAttribute('aria-label', 'Dismiss update notification');
  safeInject(
    closeBtn,
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
  );
  closeBtn.addEventListener('click', () => onDismiss());

  topRow.append(eyebrowWrap, closeBtn);

  // ── Title & Subtitle ────────────────────────────────────
  const title = document.createElement('h2');
  title.id = 'update-banner-title';
  title.className = 'update-banner-title';
  title.textContent = notes.title || `Acrylic v${version} is here!`;

  const subtitle = document.createElement('p');
  subtitle.id = 'update-banner-subtitle';
  subtitle.className = 'update-banner-subtitle';
  subtitle.textContent = notes.subtitle || "Here's what's improved in your latest update.";

  // ── Highlights list (2-3 concise items) ─────────────────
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
    iconEl.textContent = item.icon || '✨';
    iconEl.setAttribute('aria-hidden', 'true');

    const textEl = document.createElement('span');
    textEl.textContent = item.text;

    row.append(iconEl, textEl);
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
  whatsNewBtn.textContent = "What's New \u2192";
  whatsNewBtn.addEventListener('click', () => onWhatsNew(whatsNewBtn));

  actions.append(dismissBtn, whatsNewBtn);

  card.append(liveRegion, topRow, title, subtitle, itemsList, actions);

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
    const payload = {
      acrylicUpdateReady: null,
      acrylicUpdateDismissedVersion: versionToDismiss,
    };
    if (typeof store.setMany === 'function') {
      await store.setMany(payload);
    } else {
      await store.set('acrylicUpdateReady', null);
      await store.set('acrylicUpdateDismissedVersion', versionToDismiss);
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
