/*
 * Acrylic - New Tab
 * Copyright (C) 2026 Shreyash Gupta
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3.
 */

import { safeInject } from './utils.js';
import { getWhatsNewNotes } from './release-notes.js';

let activeOverlay = null;

/**
 * Opens Acrylic's glassmorphic "What's New" modal using the authoritative
 * versioned release notes in modules/release-notes.js.
 */
export function openWhatsNew({ version, triggerEl } = {}) {
  if (activeOverlay && activeOverlay.isConnected) {
    return activeOverlay;
  }

  const manifestVersion = (typeof chrome !== 'undefined' && chrome.runtime?.getManifest)
    ? chrome.runtime.getManifest().version
    : '1.3.2';
  const targetVersion = version || manifestVersion;
  const notes = getWhatsNewNotes(targetVersion);
  const items = Array.isArray(notes?.items) ? notes.items : [];
  const previousFocus = triggerEl instanceof HTMLElement
    ? triggerEl
    : (document.activeElement instanceof HTMLElement ? document.activeElement : null);

  const overlay = document.createElement('div');
  overlay.className = 'whats-new-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `What's New in Acrylic v${targetVersion}`);

  const box = document.createElement('div');
  box.className = 'whats-new-box';
  box.onclick = (e) => e.stopPropagation();

  const hdr = document.createElement('div');
  hdr.className = 'whats-new-header';

  const htitle = document.createElement('div');
  htitle.className = 'whats-new-title';
  safeInject(
    htitle,
    `<svg viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:16px;height:16px;flex-shrink:0"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>What's New`
  );

  const hbadge = document.createElement('div');
  hbadge.className = 'whats-new-version';
  hbadge.textContent = `v${targetVersion}`;

  const hclose = document.createElement('button');
  hclose.type = 'button';
  hclose.className = 'whats-new-close';
  hclose.setAttribute('aria-label', "Close What's New");
  safeInject(
    hclose,
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
  );

  hdr.append(htitle, hbadge, hclose);

  const list = document.createElement('div');
  list.className = 'whats-new-list';
  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'whats-new-item';
    const em = document.createElement('span');
    em.className = 'whats-new-item-icon';
    em.textContent = item.icon;
    em.setAttribute('aria-hidden', 'true');
    const txt = document.createElement('span');
    txt.className = 'whats-new-item-text';
    txt.textContent = item.text;
    row.append(em, txt);
    list.appendChild(row);
  });

  box.append(hdr, list);
  overlay.appendChild(box);

  let dismissed = false;
  let removed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    document.removeEventListener('keydown', wnKeyHandler);
    overlay.classList.remove('is-open');
    const finishRemoval = () => {
      if (removed) return;
      removed = true;
      overlay.removeEventListener('transitionend', onTransitionEnd);
      if (overlay.parentNode) overlay.remove();
      if (activeOverlay === overlay) activeOverlay = null;
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
    const onTransitionEnd = (e) => {
      if (e.target !== overlay || e.propertyName !== 'opacity') return;
      finishRemoval();
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      finishRemoval();
      return;
    }
    overlay.addEventListener('transitionend', onTransitionEnd);
    setTimeout(finishRemoval, 360);
  };

  const wnKeyHandler = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      dismiss();
    }
  };

  overlay.addEventListener('click', dismiss);
  hclose.addEventListener('click', (e) => {
    e.stopPropagation();
    dismiss();
  });
  document.addEventListener('keydown', wnKeyHandler);

  activeOverlay = overlay;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!dismissed && overlay.isConnected) {
        overlay.classList.add('is-open');
        hclose.focus();
      }
    });
  });

  return overlay;
}
