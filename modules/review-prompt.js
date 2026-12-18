/*
 * Acrylic - New Tab
 * Copyright (C) 2026 Shreyash Gupta
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3.
 */

/* ============================================================
   ACRYLIC — modules/review-prompt.js
   Calm, organic store rating prompt triggered by multi-signal user
   engagement (Path A) or passive loyalist usage (Path B), with
   permanent cross-device dismissal and collision-free placement.
   ============================================================ */

import { Prefs, Store, getLocalDateString } from './storage.js';
import { safeInject } from './utils.js';
import { DOM } from './dom.js';
import { bus } from './event-bus.js';
import {
  getVisibleRect,
  rectsOverlap,
  isFloatingCardSuppressed,
  isBlockingOverlayOpen,
} from './update-banner.js';

export const REVIEW_STATE_KEY = 'acrylicReviewState';
export const TAB_OPENS_KEY = 'acrylicTabOpens';
export const ACTIVE_DAYS_KEY = 'acrylicActiveDays';
export const TASKS_COMPLETED_KEY = 'acrylicTasksCompletedCount';
export const LAST_BANNER_DISMISSED_KEY = 'acrylicLastUpdateBannerDismissedAt';

export const MAX_ACTIVE_DAYS = 30;
export const MIN_TAB_OPENS = 12;
export const MIN_ACTIVE_DAYS = 2;
export const PASSIVE_TAB_OPENS = 25;
export const PASSIVE_ACTIVE_DAYS = 5;
export const SNOOZE_EXTRA_TAB_OPENS = 15;
export const SNOOZE_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
export const UPDATE_BANNER_COOLDOWN_MS = 48 * 60 * 60 * 1000;

const STYLE_ID = 'acrylic-review-prompt-styles';
const ENTER_ANIMATION_MS = 460;
const DISMISS_ANIMATION_MS = 220;
const LIVE_CLEAR_BUFFER_MS = 16;
const SIGNAL_CALM_DELAY_MS = 1400;
const PANEL_CLOSE_CALM_DELAY_MS = 900;
const PASSIVE_BOOT_DELAY_MS = 3200;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const STORE_REVIEW_URLS = {
  chrome: 'https://chromewebstore.google.com/detail/acrylic-new-tab/cfoafjghblbnolmmkglboeddfpohjihi/reviews',
  firefox: 'https://addons.mozilla.org/en-US/firefox/addon/acrylic-new-tab/reviews/',
  edge: 'https://chromewebstore.google.com/detail/acrylic-new-tab/cfoafjghblbnolmmkglboeddfpohjihi/reviews',
};

export const FEEDBACK_FORM_URL = 'https://tally.so/r/Gx4WRz';

const TERMINAL_STATUSES = new Set(['rated', 'dismissed', 'feedback']);
const VALID_STATUSES = new Set(['none', 'snoozed', 'rated', 'dismissed', 'feedback']);

const STAR_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
const CLOSE_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

let activePromptEl = null;
let isDismissing = false;
let unsubscribeStore = null;
let unsubscribePrefs = null;
let unsubscribeTaskBus = null;
let unsubscribeSignalBus = null;
let keydownHandler = null;
let resizeHandler = null;
let bodyObserver = null;
let panelCloseObserver = null;
let revealTimer = 0;
let suppressionRaf = 0;
let pendingRevealToken = 0;

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/** Resolves the correct store reviews URL for the active browser. */
export function getStoreReviewUrl({ runtimeUrl, userAgent } = {}) {
  const extUrl = typeof runtimeUrl === 'string'
    ? runtimeUrl
    : (typeof chrome !== 'undefined' && chrome.runtime?.getURL ? chrome.runtime.getURL('') : '');
  const ua = typeof userAgent === 'string'
    ? userAgent
    : (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');

  if (extUrl.startsWith('moz-extension://') || /Firefox\//i.test(ua)) {
    return STORE_REVIEW_URLS.firefox;
  }
  if (/\bEdg\//i.test(ua)) {
    return STORE_REVIEW_URLS.edge;
  }
  return STORE_REVIEW_URLS.chrome;
}

function openExternalTab(url) {
  if (typeof chrome !== 'undefined' && typeof chrome.tabs?.create === 'function') {
    try {
      const maybePromise = chrome.tabs.create({ url });
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => window.open?.(url, '_blank', 'noopener'));
      }
      return;
    } catch {
      // Fallback below
    }
  }
  window.open?.(url, '_blank', 'noopener');
}

/** Normalizes any stored review state object into a safe canonical shape. */
export function normalizeReviewState(raw) {
  if (!raw || typeof raw !== 'object') {
    return { status: 'none', dismissCount: 0, updatedAt: 0 };
  }
  const status = VALID_STATUSES.has(raw.status) ? raw.status : 'none';
  const dismissCount = Number.isFinite(Number(raw.dismissCount))
    ? Math.max(0, Math.floor(Number(raw.dismissCount)))
    : (status === 'snoozed' ? 1 : status === 'dismissed' ? 2 : 0);
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : 0;

  const normalized = { status, dismissCount, updatedAt };
  if (status === 'snoozed') {
    if (Number.isFinite(Number(raw.snoozeUntilTabOpens))) {
      normalized.snoozeUntilTabOpens = Number(raw.snoozeUntilTabOpens);
    }
    if (Number.isFinite(Number(raw.snoozeUntil))) {
      normalized.snoozeUntil = Number(raw.snoozeUntil);
    }
  }
  return normalized;
}

export function isTerminalReviewState(state) {
  return TERMINAL_STATUSES.has(normalizeReviewState(state).status);
}

/**
 * Reconciles sync and local review state copies so terminal actions on any
 * device or tab permanently win over stale local/uninitialized copies.
 */
export function resolveEffectiveReviewState(syncRaw, localRaw) {
  const syncState = normalizeReviewState(syncRaw);
  const localState = normalizeReviewState(localRaw);

  const syncTerminal = isTerminalReviewState(syncState);
  const localTerminal = isTerminalReviewState(localState);

  if (syncTerminal && localTerminal) {
    return syncState.updatedAt >= localState.updatedAt ? syncState : localState;
  }
  if (syncTerminal) return syncState;
  if (localTerminal) return localState;

  if (syncState.dismissCount !== localState.dismissCount) {
    return syncState.dismissCount > localState.dismissCount ? syncState : localState;
  }
  return syncState.updatedAt >= localState.updatedAt ? syncState : localState;
}

/** Computes the next persisted review state for a user action. */
export function computeNextReviewState(action, currentRaw, { tabOpens = 0, now = Date.now() } = {}) {
  const current = normalizeReviewState(currentRaw);

  if (action === 'rate') {
    return {
      status: 'rated',
      dismissCount: current.dismissCount,
      updatedAt: now,
    };
  }

  if (action === 'feedback') {
    return {
      status: 'feedback',
      dismissCount: current.dismissCount,
      updatedAt: now,
    };
  }

  if (action === 'dismiss') {
    if (current.dismissCount === 0) {
      return {
        status: 'snoozed',
        dismissCount: 1,
        updatedAt: now,
        snoozeUntilTabOpens: tabOpens + SNOOZE_EXTRA_TAB_OPENS,
        snoozeUntil: now + SNOOZE_DURATION_MS,
      };
    }
    return {
      status: 'dismissed',
      dismissCount: 2,
      updatedAt: now,
    };
  }

  return current;
}

/**
 * Records a local calendar YYYY-MM-DD active day into a deduplicated array
 * sorted chronologically and capped at MAX_ACTIVE_DAYS (30) entries.
 */
export function recordActiveDay(days, today = getLocalDateString()) {
  const unique = new Set();
  if (Array.isArray(days)) {
    for (const d of days) {
      if (typeof d === 'string' && DATE_RE.test(d)) {
        unique.add(d);
      }
    }
  }
  if (typeof today === 'string' && DATE_RE.test(today)) {
    unique.add(today);
  }
  return [...unique].sort().slice(-MAX_ACTIVE_DAYS);
}

/**
 * Pure eligibility evaluator for displaying the review prompt.
 * Strict Path A (mode: 'signal'): requires tabOpens >= 12 AND activeDaysCount >= 2.
 * Strict Path B (mode: 'passive'): requires tabOpens >= 25 AND activeDaysCount >= 5.
 */
export function evaluateReviewEligibility({
  reviewState,
  tabOpens = 0,
  activeDaysCount = 0,
  mode = 'signal',
  updateReady = null,
  lastUpdateBannerDismissedAt = 0,
  onboardingDone = true,
  timerRunning = false,
  now = Date.now(),
} = {}) {
  const state = normalizeReviewState(reviewState);

  if (TERMINAL_STATUSES.has(state.status)) {
    return { eligible: false, reason: 'terminal' };
  }
  if (!onboardingDone) {
    return { eligible: false, reason: 'onboarding' };
  }
  if (updateReady) {
    return { eligible: false, reason: 'update-banner-active' };
  }
  if (
    Number.isFinite(Number(lastUpdateBannerDismissedAt)) &&
    Number(lastUpdateBannerDismissedAt) > 0 &&
    now - Number(lastUpdateBannerDismissedAt) < UPDATE_BANNER_COOLDOWN_MS
  ) {
    return { eligible: false, reason: 'update-banner-cooldown' };
  }
  if (timerRunning) {
    return { eligible: false, reason: 'pomodoro-running' };
  }

  const requiredTabs = mode === 'passive' ? PASSIVE_TAB_OPENS : MIN_TAB_OPENS;
  const requiredDays = mode === 'passive' ? PASSIVE_ACTIVE_DAYS : MIN_ACTIVE_DAYS;

  if (tabOpens < requiredTabs) {
    return { eligible: false, reason: 'insufficient-tabs' };
  }
  if (activeDaysCount < requiredDays) {
    return { eligible: false, reason: 'insufficient-days' };
  }
  if (state.status === 'snoozed') {
    const targetTabs = Number(state.snoozeUntilTabOpens) || 0;
    const targetTime = Number(state.snoozeUntil) || 0;
    if (tabOpens < targetTabs || now < targetTime) {
      return { eligible: false, reason: 'snoozed' };
    }
  }

  return {
    eligible: true,
    isSecondChance: state.dismissCount >= 1,
  };
}

// ─── Scoped Styles ──────────────────────────────────────────

export function getReviewPromptStyles() {
  return `
    #review-prompt-mount {
      position: fixed;
      inset: 0;
      z-index: 55;
      pointer-events: none;
    }

    .review-prompt {
      position: fixed;
      right: 24px;
      bottom: 84px;
      z-index: 55;
      width: min(360px, calc(100vw - 48px));
      padding: 15px 18px 13px;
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
      font-family: 'Geist', var(--font-ui, 'Poppins'), sans-serif;
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
      will-change: opacity, transform;
      transition:
        opacity 200ms cubic-bezier(0.4, 0, 0.2, 1),
        transform 200ms cubic-bezier(0.4, 0, 0.2, 1);
      animation: review-prompt-in ${ENTER_ANIMATION_MS}ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .review-prompt.is-suppressed {
      opacity: 0;
      transform: translate3d(0, 4px, 0) scale(0.985);
      pointer-events: none;
    }

    @keyframes review-prompt-in {
      from {
        opacity: 0;
        transform: translate3d(0, 10px, 0) scale(0.985);
      }
      to {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
      }
    }

    .review-prompt.dismissing {
      pointer-events: none;
      animation: review-prompt-out ${DISMISS_ANIMATION_MS}ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    @keyframes review-prompt-out {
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
    .review-prompt-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 5px;
    }

    .review-prompt-title-wrap {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }

    .review-prompt-icon {
      width: 20px;
      height: 20px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: var(--text-secondary, rgba(255, 255, 255, 0.8));
    }

    .review-prompt-icon svg {
      width: 17px;
      height: 17px;
      display: block;
    }

    .review-prompt-title {
      font-size: 0.98rem;
      font-weight: 600;
      letter-spacing: -0.015em;
      line-height: 1.25;
      color: var(--text-primary, rgba(255, 255, 255, 0.94));
      margin: 0;
      min-width: 0;
    }

    .review-prompt-close {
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

    .review-prompt-close svg {
      width: 14px;
      height: 14px;
    }

    .review-prompt-close:hover {
      color: var(--text-primary, rgba(255, 255, 255, 0.92));
      background: rgba(255, 255, 255, 0.10);
      border-color: rgba(255, 255, 255, 0.14);
    }

    .review-prompt-body {
      font-size: 0.77rem;
      line-height: 1.45;
      color: var(--text-muted, rgba(255, 255, 255, 0.62));
      margin: 0 0 13px 0;
    }

    /* ── Actions ─────────────────────────────────────────── */
    .review-prompt-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .review-prompt-feedback {
      padding: 4px 2px;
      min-height: 28px;
      background: transparent;
      border: none;
      font-size: 0.72rem;
      font-weight: 500;
      color: var(--text-muted, rgba(255, 255, 255, 0.52));
      cursor: pointer;
      text-decoration: underline;
      text-decoration-color: rgba(255, 255, 255, 0.22);
      text-underline-offset: 3px;
      transition: color 160ms ease, text-decoration-color 160ms ease;
    }

    .review-prompt-feedback:hover {
      color: var(--text-primary, rgba(255, 255, 255, 0.88));
      text-decoration-color: rgba(255, 255, 255, 0.5);
    }

    .review-prompt-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
    }

    .review-prompt-btn {
      flex: 0 0 auto;
      min-height: 32px;
      padding: 6px 13px;
      border-radius: 10px;
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition:
        background 160ms ease,
        border-color 160ms ease,
        color 160ms ease,
        transform 160ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .review-prompt-btn-secondary {
      padding: 6px 11px;
      background: transparent;
      border: 1px solid transparent;
      color: var(--text-muted, rgba(255, 255, 255, 0.64));
    }

    .review-prompt-btn-secondary:hover {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.10);
      color: var(--text-primary, rgba(255, 255, 255, 0.92));
    }

    .review-prompt-btn-primary {
      background: rgba(255, 255, 255, 0.13);
      border: 1px solid rgba(255, 255, 255, 0.22);
      color: var(--text-primary, rgba(255, 255, 255, 0.95));
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }

    .review-prompt-btn-primary:hover {
      background: rgba(255, 255, 255, 0.20);
      border-color: rgba(255, 255, 255, 0.32);
    }

    .review-prompt-btn:active {
      transform: scale(0.97);
    }

    .review-prompt-close:focus-visible,
    .review-prompt-feedback:focus-visible,
    .review-prompt-btn:focus-visible {
      outline: 2px solid rgba(147, 197, 253, 0.92);
      outline-offset: 2px;
      box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.2);
    }

    .review-prompt-sr-only {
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
    #app-body.bg-bright .review-prompt {
      background: rgba(255, 255, 255, 0.62);
      border-color: rgba(15, 23, 42, 0.14);
      box-shadow:
        0 20px 52px rgba(15, 23, 42, 0.16),
        inset 0 1px 0 rgba(255, 255, 255, 0.72);
    }

    #app-body.bg-bright .review-prompt-icon {
      color: rgba(15, 23, 42, 0.76);
    }

    #app-body.bg-bright .review-prompt-close:hover {
      background: rgba(15, 23, 42, 0.08);
      border-color: rgba(15, 23, 42, 0.12);
    }

    #app-body.bg-bright .review-prompt-feedback {
      color: rgba(15, 23, 42, 0.58);
      text-decoration-color: rgba(15, 23, 42, 0.24);
    }

    #app-body.bg-bright .review-prompt-feedback:hover {
      color: rgba(15, 23, 42, 0.92);
      text-decoration-color: rgba(15, 23, 42, 0.55);
    }

    #app-body.bg-bright .review-prompt-btn-secondary {
      color: rgba(15, 23, 42, 0.66);
    }

    #app-body.bg-bright .review-prompt-btn-secondary:hover {
      background: rgba(15, 23, 42, 0.07);
      border-color: rgba(15, 23, 42, 0.12);
      color: rgba(15, 23, 42, 0.92);
    }

    #app-body.bg-bright .review-prompt-btn-primary {
      background: rgba(15, 23, 42, 0.11);
      border-color: rgba(15, 23, 42, 0.20);
      color: rgba(15, 23, 42, 0.94);
      box-shadow: none;
    }

    #app-body.bg-bright .review-prompt-btn-primary:hover {
      background: rgba(15, 23, 42, 0.17);
      border-color: rgba(15, 23, 42, 0.28);
    }

    @media (max-width: 640px) {
      .review-prompt {
        right: 16px;
        bottom: 84px;
        width: min(360px, calc(100vw - 32px));
        padding: 12px 13px 11px;
        border-radius: 16px;
      }

      .review-prompt-title {
        font-size: 0.92rem;
      }

      .review-prompt-body {
        font-size: 0.72rem;
        line-height: 1.4;
        margin-bottom: 10px;
      }

      .review-prompt-footer {
        flex-wrap: wrap;
        gap: 6px;
      }

      .review-prompt-actions {
        flex: 1;
      }

      .review-prompt-btn {
        min-height: 31px;
        padding: 5px 11px;
        font-size: 0.72rem;
        border-radius: 9px;
      }
    }

    @media (prefers-reduced-transparency: reduce) {
      .review-prompt {
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        background: var(--glass-bg, rgba(20, 20, 30, 0.94));
      }

      #app-body.bg-bright .review-prompt {
        background: rgba(245, 245, 245, 0.94);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .review-prompt,
      .review-prompt-btn,
      .review-prompt-close,
      .review-prompt-feedback {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
        filter: none !important;
      }

      .review-prompt.is-suppressed {
        opacity: 0 !important;
      }
    }
  `;
}

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = getReviewPromptStyles();
  document.head.appendChild(style);
}

// ─── Lifecycle & DOM Helpers ────────────────────────────────

function clearPendingReveal() {
  pendingRevealToken++;
  if (revealTimer) {
    clearTimeout(revealTimer);
    revealTimer = 0;
  }
  if (panelCloseObserver) {
    panelCloseObserver.disconnect();
    panelCloseObserver = null;
  }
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

function removePromptNode(card) {
  detachGlobalListeners();
  if (card?.parentNode) {
    card.remove();
  }
  if (activePromptEl === card) {
    activePromptEl = null;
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
    removePromptNode(card);
    return;
  }

  card.classList.add('dismissing');
  let removed = false;
  const cleanup = (event) => {
    if (event && event.target !== card) return;
    if (removed) return;
    removed = true;
    removePromptNode(card);
  };
  card.addEventListener('animationend', cleanup);
  setTimeout(() => cleanup(), DISMISS_ANIMATION_MS + 40);
}

function positionReviewPrompt(card) {
  if (!(card instanceof HTMLElement) || !card.isConnected) return;

  card.style.left = '';
  card.style.right = '';
  card.style.top = '';
  card.style.bottom = '';
  card.style.width = '';

  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const margin = vw <= 640 ? 16 : 24;
  const width = Math.min(360, Math.max(260, vw - margin * 2));

  card.style.width = `${width}px`;
  card.style.right = `${margin}px`;
  card.style.left = 'auto';
  card.style.top = 'auto';

  const brRect = getVisibleRect(document.getElementById('bottom-right-controls'));
  let bottomPos = brRect ? Math.max(84, vh - Math.round(brRect.top) + 16) : 84;
  card.style.bottom = `${bottomPos}px`;

  const cardRect = card.getBoundingClientRect?.();
  if (!cardRect) return;

  const bottomObstacles = [
    getVisibleRect(document.getElementById('quicklinks-zone')),
    getVisibleRect(document.getElementById('bottom-left-controls')),
  ].filter(Boolean);

  for (const obs of bottomObstacles) {
    if (rectsOverlap(cardRect, obs, 10)) {
      bottomPos = Math.max(bottomPos, vh - Math.round(obs.top) + 12);
    }
  }

  const middleRect = getVisibleRect(document.getElementById('middle-zone'));
  if (middleRect) {
    const maxBottomBeforeMiddle = vh - Math.round(middleRect.bottom) - Math.round(cardRect.height) - 10;
    if (maxBottomBeforeMiddle >= 76) {
      bottomPos = Math.min(bottomPos, Math.max(bottomPos, maxBottomBeforeMiddle));
    }
  }

  card.style.bottom = `${Math.min(bottomPos, Math.max(margin, vh - Math.round(cardRect.height) - margin))}px`;
}

function hasActiveBlockingUi() {
  const body = document.body;
  if (!body) return false;
  if (
    body.classList.contains('is-settings-open') ||
    body.classList.contains('is-layout-editing') ||
    body.classList.contains('zen-mode-active') ||
    body.classList.contains('zen-mode-entering')
  ) {
    return true;
  }
  return Boolean(
    document.querySelector(
      '.whats-new-overlay.is-open, .confirm-dialog-overlay, .modal-overlay, .manage-links-panel.open, .tasks-panel.open, #right-panel.open, #engine-picker.open, .welcome-card'
    )
  );
}

function syncSuppression() {
  if (!activePromptEl || isDismissing) return;
  const suppressed =
    isFloatingCardSuppressed() ||
    Boolean(document.querySelector('.update-banner, #right-panel.open, .tasks-panel.open'));
  activePromptEl.classList.toggle('is-suppressed', suppressed);
  activePromptEl.setAttribute('aria-hidden', String(suppressed));
}

function scheduleSuppressionSync() {
  if (suppressionRaf) return;
  suppressionRaf = requestAnimationFrame(() => {
    suppressionRaf = 0;
    syncSuppression();
  });
}

function buildPromptCard({ isSecondChance, onRate, onDismiss, onFeedback }) {
  const card = document.createElement('section');
  card.className = 'review-prompt';
  card.setAttribute('role', 'region');
  card.setAttribute('aria-labelledby', 'review-prompt-title');
  card.setAttribute('aria-describedby', 'review-prompt-body');

  const liveRegion = document.createElement('div');
  liveRegion.className = 'review-prompt-sr-only';
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('role', 'status');

  const header = document.createElement('div');
  header.className = 'review-prompt-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'review-prompt-title-wrap';

  const iconEl = document.createElement('span');
  iconEl.className = 'review-prompt-icon';
  iconEl.setAttribute('aria-hidden', 'true');
  safeInject(iconEl, STAR_ICON_SVG);

  const title = document.createElement('h2');
  title.id = 'review-prompt-title';
  title.className = 'review-prompt-title';
  title.textContent = 'Enjoying Acrylic?';

  titleWrap.append(iconEl, title);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'review-prompt-close';
  closeBtn.setAttribute('aria-label', 'Dismiss rating prompt');
  safeInject(closeBtn, CLOSE_ICON_SVG);
  closeBtn.addEventListener('click', () => onDismiss());

  header.append(titleWrap, closeBtn);

  const body = document.createElement('p');
  body.id = 'review-prompt-body';
  body.className = 'review-prompt-body';
  body.textContent = 'A quick rating helps an indie dev keep Acrylic fast, private, and ad-free.';

  const footer = document.createElement('div');
  footer.className = 'review-prompt-footer';

  const feedbackBtn = document.createElement('button');
  feedbackBtn.type = 'button';
  feedbackBtn.className = 'review-prompt-feedback';
  feedbackBtn.textContent = 'Send feedback';
  feedbackBtn.addEventListener('click', () => onFeedback());

  const actions = document.createElement('div');
  actions.className = 'review-prompt-actions';

  const secondaryBtn = document.createElement('button');
  secondaryBtn.type = 'button';
  secondaryBtn.className = 'review-prompt-btn review-prompt-btn-secondary';
  secondaryBtn.textContent = isSecondChance ? 'No thanks' : 'Maybe later';
  secondaryBtn.addEventListener('click', () => onDismiss());

  const primaryBtn = document.createElement('button');
  primaryBtn.type = 'button';
  primaryBtn.className = 'review-prompt-btn review-prompt-btn-primary';
  primaryBtn.textContent = 'Rate Acrylic';
  primaryBtn.addEventListener('click', () => onRate());

  actions.append(secondaryBtn, primaryBtn);
  footer.append(feedbackBtn, actions);
  card.append(liveRegion, header, body, footer);

  setTimeout(() => {
    if (liveRegion.isConnected) {
      liveRegion.textContent = `${title.textContent} ${body.textContent}`;
    }
  }, LIVE_CLEAR_BUFFER_MS);

  return card;
}

// ─── Public API ─────────────────────────────────────────────

export function resetReviewPromptStateForTest() {
  clearPendingReveal();
  if (unsubscribeStore) {
    unsubscribeStore();
    unsubscribeStore = null;
  }
  if (unsubscribePrefs) {
    unsubscribePrefs();
    unsubscribePrefs = null;
  }
  if (unsubscribeTaskBus) {
    unsubscribeTaskBus();
    unsubscribeTaskBus = null;
  }
  if (unsubscribeSignalBus) {
    unsubscribeSignalBus();
    unsubscribeSignalBus = null;
  }
  if (activePromptEl) {
    removePromptNode(activePromptEl);
  } else {
    detachGlobalListeners();
  }
}

export async function initReviewPrompt(options = {}) {
  const store = options.store || Store;
  const prefs = options.prefs || Prefs;
  const eventBus = options.eventBus || bus;
  const openUrl = options.openUrl || openExternalTab;
  const getNow = typeof options.now === 'function' ? options.now : () => Date.now();
  const getToday = typeof options.today === 'function' ? options.today : () => getLocalDateString();
  const calmDelayMs = Number.isFinite(options.calmDelayMs)
    ? options.calmDelayMs
    : (Number.isFinite(options.desktopCalmDelayMs) ? options.desktopCalmDelayMs : SIGNAL_CALM_DELAY_MS);
  const panelCloseDelayMs = Number.isFinite(options.panelCloseDelayMs)
    ? options.panelCloseDelayMs
    : PANEL_CLOSE_CALM_DELAY_MS;
  const passiveBootDelayMs = Number.isFinite(options.passiveBootDelayMs)
    ? options.passiveBootDelayMs
    : PASSIVE_BOOT_DELAY_MS;

  let disposed = false;
  let queuedEvents = [];
  let readyForEvents = false;
  let cachedState = { status: 'none', dismissCount: 0, updatedAt: 0 };
  let currentTabOpens = 0;
  let currentActiveDays = [];
  let currentTasksCompleted = 0;
  let cachedDailyStatsCount = 0;
  let cachedTimerWasRunning = false;
  let pendingPomodoroCompleted = false;

  const persistReviewState = async (nextState) => {
    cachedState = nextState;
    await Promise.all([
      prefs.set(REVIEW_STATE_KEY, nextState).catch(() => {}),
      store.set(REVIEW_STATE_KEY, nextState).catch(() => {}),
    ]);
  };

  const handleAction = async (action) => {
    if (isDismissing) return;
    const nextState = computeNextReviewState(action, cachedState, {
      tabOpens: currentTabOpens,
      now: getNow(),
    });
    clearPendingReveal();
    if (activePromptEl) {
      playDismissAndRemove(activePromptEl);
    }
    await persistReviewState(nextState);

    if (action === 'rate') {
      openUrl(getStoreReviewUrl({ runtimeUrl: options.runtimeUrl, userAgent: options.userAgent }));
    } else if (action === 'feedback') {
      openUrl(FEEDBACK_FORM_URL);
    }
  };

  const showPromptIfEligible = async (mode = 'signal') => {
    if (disposed || activePromptEl || document.querySelector('.review-prompt')) return;

    const [
      syncState,
      localState,
      tabOpensVal,
      activeDaysVal,
      updateReady,
      lastBannerDismissedAt,
      onboardingDone,
      timerState,
    ] = await Promise.all([
      prefs.get(REVIEW_STATE_KEY).catch(() => null),
      store.get(REVIEW_STATE_KEY, null),
      store.get(TAB_OPENS_KEY, 0),
      store.get(ACTIVE_DAYS_KEY, null),
      store.get('acrylicUpdateReady', null),
      store.get(LAST_BANNER_DISMISSED_KEY, 0),
      prefs.get('onboardingDone').catch(() => true),
      store.getTimerState ? store.getTimerState() : store.get('timerState', null),
    ]);

    if (disposed || activePromptEl || document.querySelector('.review-prompt')) return;

    cachedState = resolveEffectiveReviewState(syncState, localState);
    currentTabOpens = Number(tabOpensVal) || currentTabOpens;
    if (Array.isArray(activeDaysVal)) {
      currentActiveDays = recordActiveDay(activeDaysVal, null);
    }

    if (document.querySelector('.update-banner') || hasActiveBlockingUi()) {
      return;
    }
    if (isFloatingCardSuppressed() || isBlockingOverlayOpen()) {
      return;
    }

    const decision = evaluateReviewEligibility({
      reviewState: cachedState,
      tabOpens: currentTabOpens,
      activeDaysCount: currentActiveDays.length,
      mode,
      updateReady,
      lastUpdateBannerDismissedAt: lastBannerDismissedAt,
      onboardingDone: onboardingDone !== false,
      timerRunning: Boolean(timerState?.isRunning),
      now: getNow(),
    });

    if (!decision.eligible) return;

    injectStyles();
    isDismissing = false;

    const card = buildPromptCard({
      isSecondChance: decision.isSecondChance,
      onRate: () => handleAction('rate'),
      onDismiss: () => handleAction('dismiss'),
      onFeedback: () => handleAction('feedback'),
    });

    const mount = DOM.reviewPromptMount || document.body;
    mount.appendChild(card);
    activePromptEl = card;

    positionReviewPrompt(card);
    syncSuppression();

    keydownHandler = (e) => {
      if (e.key !== 'Escape') return;
      if (!activePromptEl || isDismissing) return;
      const focusInside = activePromptEl.contains(document.activeElement);
      if (!focusInside && (activePromptEl.classList.contains('is-suppressed') || isBlockingOverlayOpen())) {
        return;
      }
      if (document.querySelector('.confirm-dialog-overlay, .whats-new-overlay.is-open, .modal-overlay.is-open')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      handleAction('dismiss');
    };
    document.addEventListener('keydown', keydownHandler);

    resizeHandler = () => positionReviewPrompt(card);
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

  const scheduleCalmReveal = (mode = 'signal') => {
    clearPendingReveal();
    const token = pendingRevealToken;

    const startCalmTimer = (delayMs) => {
      if (disposed || token !== pendingRevealToken) return;
      if (delayMs <= 0) {
        showPromptIfEligible(mode).catch(() => {});
        return;
      }
      revealTimer = setTimeout(() => {
        revealTimer = 0;
        if (disposed || token !== pendingRevealToken) return;
        showPromptIfEligible(mode).catch(() => {});
      }, delayMs);
    };

    if (hasActiveBlockingUi()) {
      if (typeof MutationObserver === 'function' && document.body) {
        panelCloseObserver = new MutationObserver(() => {
          if (!hasActiveBlockingUi()) {
            if (panelCloseObserver) {
              panelCloseObserver.disconnect();
              panelCloseObserver = null;
            }
            startCalmTimer(panelCloseDelayMs);
          }
        });
        panelCloseObserver.observe(document.body, {
          attributes: true,
          attributeFilter: ['class'],
          childList: true,
          subtree: true,
        });
      }
      return;
    }

    startCalmTimer(mode === 'passive' ? passiveBootDelayMs : calmDelayMs);
  };

  const triggerSignal = () => {
    if (disposed || isTerminalReviewState(cachedState)) return;
    if (currentTabOpens < MIN_TAB_OPENS || currentActiveDays.length < MIN_ACTIVE_DAYS) return;
    scheduleCalmReveal('signal');
  };

  const processTaskCompleted = async () => {
    if (disposed || isTerminalReviewState(cachedState)) return;
    currentTasksCompleted += 1;
    await store.set(TASKS_COMPLETED_KEY, currentTasksCompleted).catch(() => {});
    triggerSignal();
  };

  const onTaskCompleted = () => {
    if (!readyForEvents) {
      queuedEvents.push('taskCompleted');
      return;
    }
    processTaskCompleted().catch(() => {});
  };

  const onReviewSignal = () => {
    if (!readyForEvents) {
      queuedEvents.push('reviewSignal');
      return;
    }
    triggerSignal();
  };

  eventBus.addEventListener('taskCompleted', onTaskCompleted);
  unsubscribeTaskBus = () => eventBus.removeEventListener('taskCompleted', onTaskCompleted);

  eventBus.addEventListener('reviewSignal', onReviewSignal);
  unsubscribeSignalBus = () => eventBus.removeEventListener('reviewSignal', onReviewSignal);

  const cleanup = () => {
    disposed = true;
    clearPendingReveal();
    if (unsubscribeTaskBus) {
      unsubscribeTaskBus();
      unsubscribeTaskBus = null;
    }
    if (unsubscribeSignalBus) {
      unsubscribeSignalBus();
      unsubscribeSignalBus = null;
    }
    if (unsubscribeStore) {
      unsubscribeStore();
      unsubscribeStore = null;
    }
    if (unsubscribePrefs) {
      unsubscribePrefs();
      unsubscribePrefs = null;
    }
    if (activePromptEl) {
      removePromptNode(activePromptEl);
    } else {
      detachGlobalListeners();
    }
  };

  const [
    syncState,
    localState,
    storedTabOpens,
    storedActiveDays,
    storedTasksCompleted,
    storedTasks,
    storedDailyStats,
    storedTimerState,
  ] = await Promise.all([
    prefs.get(REVIEW_STATE_KEY).catch(() => null),
    store.get(REVIEW_STATE_KEY, null),
    store.get(TAB_OPENS_KEY, 0),
    store.get(ACTIVE_DAYS_KEY, null),
    store.get(TASKS_COMPLETED_KEY, null),
    store.getTasks ? store.getTasks() : store.get('tasks', []),
    store.getDailyStats ? store.getDailyStats() : store.get('dailyStats', null),
    store.getTimerState ? store.getTimerState() : store.get('timerState', null),
  ]);

  if (disposed) return cleanup;

  cachedDailyStatsCount = Number(storedDailyStats?.count) || 0;
  cachedTimerWasRunning = Boolean(storedTimerState?.isRunning);
  cachedState = resolveEffectiveReviewState(syncState, localState);

  // Mirror resolved state across sync/local if one copy was missing or stale
  const normalizedSync = normalizeReviewState(syncState);
  const normalizedLocal = normalizeReviewState(localState);
  if (
    cachedState.status !== 'none' &&
    (normalizedSync.status !== cachedState.status || normalizedSync.dismissCount !== cachedState.dismissCount)
  ) {
    prefs.set(REVIEW_STATE_KEY, cachedState).catch(() => {});
  }
  if (
    cachedState.status !== 'none' &&
    (normalizedLocal.status !== cachedState.status || normalizedLocal.dismissCount !== cachedState.dismissCount)
  ) {
    store.set(REVIEW_STATE_KEY, cachedState).catch(() => {});
  }

  // Never allocate observers or increment counters once permanently resolved
  if (isTerminalReviewState(cachedState)) {
    if (unsubscribeTaskBus) {
      unsubscribeTaskBus();
      unsubscribeTaskBus = null;
    }
    if (unsubscribeSignalBus) {
      unsubscribeSignalBus();
      unsubscribeSignalBus = null;
    }
    return cleanup;
  }

  currentTabOpens = (Number.isFinite(Number(storedTabOpens)) ? Math.max(0, Math.floor(Number(storedTabOpens))) : 0) + 1;
  currentActiveDays = recordActiveDay(storedActiveDays, getToday());

  const localPatch = {
    [TAB_OPENS_KEY]: currentTabOpens,
    [ACTIVE_DAYS_KEY]: currentActiveDays,
  };

  if (storedTasksCompleted == null) {
    const baseline = Array.isArray(storedTasks)
      ? storedTasks.filter((t) => Boolean(t?.completed)).length
      : 0;
    currentTasksCompleted = baseline;
    localPatch[TASKS_COMPLETED_KEY] = baseline;
  } else {
    currentTasksCompleted = Math.max(0, Math.floor(Number(storedTasksCompleted)) || 0);
  }

  if (typeof store.setMany === 'function') {
    await store.setMany(localPatch);
  } else {
    await Promise.all(Object.entries(localPatch).map(([k, v]) => store.set(k, v)));
  }

  if (disposed) return cleanup;

  const handleExternalStateChange = (nextRaw) => {
    const nextResolved = resolveEffectiveReviewState(nextRaw, cachedState);
    cachedState = nextResolved;
    if (isTerminalReviewState(nextResolved) || nextResolved.status === 'snoozed') {
      clearPendingReveal();
      if (activePromptEl) {
        playDismissAndRemove(activePromptEl);
      }
    }
  };

  if (!unsubscribeStore && typeof store.onChange === 'function') {
    unsubscribeStore = store.onChange((changes) => {
      if (REVIEW_STATE_KEY in changes) {
        handleExternalStateChange(changes[REVIEW_STATE_KEY]);
      }
      if ('acrylicUpdateReady' in changes && changes.acrylicUpdateReady) {
        clearPendingReveal();
        if (activePromptEl) playDismissAndRemove(activePromptEl);
      }
      if ('dailyStats' in changes && changes.dailyStats) {
        const nextCount = Number(changes.dailyStats.count) || 0;
        const isToday = changes.dailyStats.date === getToday();
        if (isToday && nextCount > cachedDailyStatsCount) {
          pendingPomodoroCompleted = true;
        }
        cachedDailyStatsCount = nextCount;
      }
      if ('timerState' in changes && changes.timerState) {
        if (changes.timerState.isRunning) {
          cachedTimerWasRunning = true;
          clearPendingReveal();
          if (activePromptEl) playDismissAndRemove(activePromptEl);
        } else {
          const isBreakNext =
            changes.timerState.mode === 'shortBreak' || changes.timerState.mode === 'longBreak';
          const completedTransition = pendingPomodoroCompleted || (cachedTimerWasRunning && isBreakNext);
          cachedTimerWasRunning = false;
          pendingPomodoroCompleted = false;
          if (completedTransition) {
            triggerSignal();
          }
        }
      }
    });
  }

  if (!unsubscribePrefs && typeof prefs.onChange === 'function') {
    unsubscribePrefs = prefs.onChange((changes) => {
      if (REVIEW_STATE_KEY in changes) {
        handleExternalStateChange(changes[REVIEW_STATE_KEY]);
      }
    });
  }

  readyForEvents = true;
  if (queuedEvents.length > 0) {
    const events = queuedEvents;
    queuedEvents = [];
    if (events.includes('taskCompleted')) {
      await processTaskCompleted();
    } else {
      triggerSignal();
    }
  } else if (currentTabOpens >= PASSIVE_TAB_OPENS && currentActiveDays.length >= PASSIVE_ACTIVE_DAYS) {
    scheduleCalmReveal('passive');
  }

  return cleanup;
}
