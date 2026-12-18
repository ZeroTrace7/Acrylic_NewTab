import test from 'node:test';
import assert from 'node:assert';
import {
  REVIEW_STATE_KEY,
  TAB_OPENS_KEY,
  ACTIVE_DAYS_KEY,
  TASKS_COMPLETED_KEY,
  LAST_BANNER_DISMISSED_KEY,
  UPDATE_BANNER_COOLDOWN_MS,
  SNOOZE_DURATION_MS,
  STORE_REVIEW_URLS,
  FEEDBACK_FORM_URL,
  getStoreReviewUrl,
  recordActiveDay,
  normalizeReviewState,
  resolveEffectiveReviewState,
  computeNextReviewState,
  evaluateReviewEligibility,
  getReviewPromptStyles,
  initReviewPrompt,
  resetReviewPromptStateForTest,
} from '../modules/review-prompt.js';

function createDualStorageMocks(initialLocal = {}, initialSync = {}) {
  const localData = { ...initialLocal };
  const syncData = { ...initialSync };
  const localListeners = new Set();
  const syncListeners = new Set();

  const makeWrapper = (data, listeners) => ({
    data,
    async get(key, fallback = null) {
      if (key in data) return data[key];
      return fallback;
    },
    async set(key, value) {
      data[key] = value;
      for (const fn of [...listeners]) fn({ [key]: value });
    },
    async setMany(obj) {
      const flat = {};
      for (const [k, v] of Object.entries(obj)) {
        data[k] = v;
        flat[k] = v;
      }
      for (const fn of [...listeners]) fn(flat);
    },
    async getTasks() {
      return data.tasks || [];
    },
    async getTimerState() {
      return data.timerState || { mode: 'pomodoro', isRunning: false, timeLeft: 1500, endTime: 0 };
    },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  });

  return {
    localData,
    syncData,
    store: makeWrapper(localData, localListeners),
    prefs: makeWrapper(syncData, syncListeners),
  };
}

function createDomEnv({ reducedMotion = false, width = 1280, height = 800, tasksPanelOpen = false } = {}) {
  class MockElement {
    constructor(tagName = 'div') {
      this.tagName = String(tagName).toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.attrs = new Map();
      this.style = {};
      this.dataset = {};
      this._id = '';
      this._classList = new Set();
      this._listeners = new Map();
      this._textContent = '';
      this.type = '';
      this.disabled = false;
      this.isConnected = false;
    }

    get id() { return this._id; }
    set id(val) { this._id = String(val); }

    get className() { return [...this._classList].join(' '); }
    set className(val) {
      this._classList = new Set(String(val).split(/\s+/).filter(Boolean));
    }

    get classList() {
      const set = this._classList;
      return {
        add: (...names) => names.forEach((n) => set.add(n)),
        remove: (...names) => names.forEach((n) => set.delete(n)),
        contains: (name) => set.has(name),
        toggle: (name, force) => {
          const next = force === undefined ? !set.has(name) : Boolean(force);
          next ? set.add(name) : set.delete(name);
          return next;
        },
      };
    }

    get textContent() {
      if (this.children.length === 0) return this._textContent;
      return this._textContent + this.children.map((c) => c.textContent).join('');
    }
    set textContent(val) {
      this._textContent = val == null ? '' : String(val);
      this.children = [];
    }

    set innerHTML(val) { this._innerHTML = String(val); }
    get innerHTML() { return this._innerHTML || ''; }

    get content() {
      const marker = new MockElement('template-fragment');
      marker._rawHtml = this._innerHTML || '';
      return marker;
    }

    cloneNode() {
      const cloned = new MockElement(this.tagName);
      cloned._textContent = this._textContent;
      cloned._rawHtml = this._rawHtml;
      return cloned;
    }

    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      const markConnected = (node, state) => {
        node.isConnected = state;
        for (const c of node.children || []) markConnected(c, state);
      };
      markConnected(child, this.isConnected);
      this.children.push(child);
      return child;
    }

    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    }

    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
      const markDisconnected = (node) => {
        node.isConnected = false;
        for (const c of node.children || []) markDisconnected(c);
      };
      markDisconnected(this);
    }

    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
    hasAttribute(k) { return this.attrs.has(k); }

    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) { this._listeners.get(type)?.delete(fn); }
    dispatchEvent(event) {
      const ev = event || {};
      ev.target = ev.target || this;
      ev.preventDefault = ev.preventDefault || (() => {});
      ev.stopPropagation = ev.stopPropagation || (() => {});
      for (const fn of [...(this._listeners.get(ev.type) || [])]) fn(ev);
    }
    click() { this.dispatchEvent({ type: 'click' }); }
    focus() { doc.activeElement = this; }
    contains(node) {
      if (node === this) return true;
      return this.children.some((c) => c.contains(node));
    }
    getBoundingClientRect() {
      return { left: 24, top: 24, right: 384, bottom: 204, width: 360, height: 180 };
    }

    _matchesSimpleSelector(sel) {
      const parts = sel.trim().split(/(?=[.#])/).filter(Boolean);
      for (const part of parts) {
        if (part.startsWith('#') && this._id !== part.slice(1)) return false;
        if (part.startsWith('.') && !this._classList.has(part.slice(1))) return false;
      }
      return parts.length > 0;
    }

    querySelector(selector) {
      const choices = selector.split(',').map((s) => s.trim()).filter(Boolean);
      const visit = (node) => {
        for (const child of node.children) {
          if (choices.some((c) => child._matchesSimpleSelector(c))) return child;
          const found = visit(child);
          if (found) return found;
        }
        return null;
      };
      return visit(this);
    }

    querySelectorAll(selector) {
      const choices = selector.split(',').map((s) => s.trim()).filter(Boolean);
      const out = [];
      const visit = (node) => {
        for (const child of node.children) {
          if (choices.some((c) => child._matchesSimpleSelector(c))) out.push(child);
          visit(child);
        }
      };
      visit(this);
      return out;
    }
  }

  const head = new MockElement('head');
  head.isConnected = true;
  const body = new MockElement('body');
  body.id = 'app-body';
  body.isConnected = true;

  const mount = new MockElement('div');
  mount.id = 'review-prompt-mount';
  body.appendChild(mount);

  const tasksPanel = new MockElement('div');
  tasksPanel.id = 'tasks-panel';
  tasksPanel.className = tasksPanelOpen ? 'glass tasks-panel open' : 'glass tasks-panel';
  body.appendChild(tasksPanel);

  const docListeners = new Map();
  const winListeners = new Map();
  const mutationObservers = [];

  const doc = {
    head,
    body,
    activeElement: body,
    createElement: (tag) => new MockElement(tag),
    getElementById: (id) => {
      if (id === 'app-body') return body;
      return head.querySelector(`#${id}`) || body.querySelector(`#${id}`);
    },
    querySelector: (sel) => head.querySelector(sel) || body.querySelector(sel),
    querySelectorAll: (sel) => [...head.querySelectorAll(sel), ...body.querySelectorAll(sel)],
    addEventListener: (type, fn) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => { docListeners.get(type)?.delete(fn); },
    dispatchEvent: (ev) => {
      ev.preventDefault = ev.preventDefault || (() => {});
      ev.stopPropagation = ev.stopPropagation || (() => {});
      for (const fn of [...(docListeners.get(ev.type) || [])]) fn(ev);
    },
  };

  const win = {
    innerWidth: width,
    innerHeight: height,
    matchMedia: (q) => ({
      matches: q.includes('prefers-reduced-motion: reduce') ? reducedMotion : false,
    }),
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    addEventListener: (type, fn) => {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => { winListeners.get(type)?.delete(fn); },
  };

  const prevGlobals = {
    document: globalThis.document,
    window: globalThis.window,
    HTMLElement: globalThis.HTMLElement,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    MutationObserver: globalThis.MutationObserver,
  };

  globalThis.document = doc;
  globalThis.window = win;
  globalThis.HTMLElement = MockElement;
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  globalThis.MutationObserver = class {
    constructor(cb) {
      this._cb = cb;
      mutationObservers.push(this);
    }
    observe(target) { this._target = target; }
    disconnect() { this._disconnected = true; }
    trigger() {
      if (!this._disconnected) this._cb([]);
    }
  };

  return {
    doc,
    win,
    body,
    mount,
    tasksPanel,
    mutationObservers,
    restore() {
      globalThis.document = prevGlobals.document;
      globalThis.window = prevGlobals.window;
      globalThis.HTMLElement = prevGlobals.HTMLElement;
      globalThis.requestAnimationFrame = prevGlobals.requestAnimationFrame;
      globalThis.cancelAnimationFrame = prevGlobals.cancelAnimationFrame;
      globalThis.MutationObserver = prevGlobals.MutationObserver;
    },
  };
}

test('1. getStoreReviewUrl routes Chrome, Edge, and Firefox cleanly', () => {
  assert.strictEqual(
    getStoreReviewUrl({ runtimeUrl: 'chrome-extension://abc/', userAgent: 'Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36' }),
    STORE_REVIEW_URLS.chrome
  );
  assert.strictEqual(
    getStoreReviewUrl({ runtimeUrl: 'chrome-extension://abc/', userAgent: 'Mozilla/5.0 Chrome/130.0.0.0 Edg/130.0.0.0' }),
    STORE_REVIEW_URLS.edge
  );
  assert.strictEqual(
    getStoreReviewUrl({ runtimeUrl: 'moz-extension://uuid/', userAgent: 'Mozilla/5.0 Firefox/142.0' }),
    STORE_REVIEW_URLS.firefox
  );
  assert.strictEqual(
    getStoreReviewUrl({ runtimeUrl: '', userAgent: 'Mozilla/5.0 Gecko/20100101 Firefox/142.0' }),
    STORE_REVIEW_URLS.firefox
  );
});

test('2. Strict eligibility requires >= 12 opens & >= 2 active days (Path A) or >= 25 opens & >= 5 days (Path B)', () => {
  const now = 1_800_000_000_000;

  assert.deepStrictEqual(
    evaluateReviewEligibility({ tabOpens: 11, activeDaysCount: 3, now }),
    { eligible: false, reason: 'insufficient-tabs' }
  );

  // Day-1 users cannot bypass active-days gate even with high tab opens
  assert.deepStrictEqual(
    evaluateReviewEligibility({ tabOpens: 20, activeDaysCount: 1, now }),
    { eligible: false, reason: 'insufficient-days' }
  );

  assert.deepStrictEqual(
    evaluateReviewEligibility({
      tabOpens: 20,
      activeDaysCount: 2,
      updateReady: { version: '1.3.3' },
      now,
    }),
    { eligible: false, reason: 'update-banner-active' }
  );

  assert.deepStrictEqual(
    evaluateReviewEligibility({
      tabOpens: 20,
      activeDaysCount: 2,
      lastUpdateBannerDismissedAt: now - (UPDATE_BANNER_COOLDOWN_MS - 60_000),
      now,
    }),
    { eligible: false, reason: 'update-banner-cooldown' }
  );

  assert.deepStrictEqual(
    evaluateReviewEligibility({
      tabOpens: 20,
      activeDaysCount: 2,
      lastUpdateBannerDismissedAt: now - UPDATE_BANNER_COOLDOWN_MS - 1,
      timerRunning: true,
      now,
    }),
    { eligible: false, reason: 'pomodoro-running' }
  );

  assert.deepStrictEqual(
    evaluateReviewEligibility({
      tabOpens: 12,
      activeDaysCount: 2,
      lastUpdateBannerDismissedAt: now - UPDATE_BANNER_COOLDOWN_MS - 1,
      now,
    }),
    { eligible: true, isSecondChance: false }
  );

  // Path B passive loyalist strict gates
  assert.deepStrictEqual(
    evaluateReviewEligibility({ tabOpens: 24, activeDaysCount: 5, mode: 'passive', now }),
    { eligible: false, reason: 'insufficient-tabs' }
  );
  assert.deepStrictEqual(
    evaluateReviewEligibility({ tabOpens: 25, activeDaysCount: 4, mode: 'passive', now }),
    { eligible: false, reason: 'insufficient-days' }
  );
  assert.deepStrictEqual(
    evaluateReviewEligibility({ tabOpens: 25, activeDaysCount: 5, mode: 'passive', now }),
    { eligible: true, isSecondChance: false }
  );
});

test('3. State machine permanently blocks after rated, feedback, or 2nd dismissal', () => {
  const t0 = 1_800_000_000_000;

  // First dismiss -> snoozed for +15 tabs and 30 days
  const snoozed = computeNextReviewState('dismiss', null, { tabOpens: 15, now: t0 });
  assert.strictEqual(snoozed.status, 'snoozed');
  assert.strictEqual(snoozed.dismissCount, 1);
  assert.strictEqual(snoozed.snoozeUntilTabOpens, 30);
  assert.strictEqual(snoozed.snoozeUntil, t0 + SNOOZE_DURATION_MS);

  // Blocked during snooze window
  assert.strictEqual(
    evaluateReviewEligibility({ reviewState: snoozed, tabOpens: 35, activeDaysCount: 5, now: t0 + 1000 }).reason,
    'snoozed'
  );
  assert.strictEqual(
    evaluateReviewEligibility({ reviewState: snoozed, tabOpens: 29, activeDaysCount: 5, now: t0 + SNOOZE_DURATION_MS + 1000 }).reason,
    'snoozed'
  );

  // Eligible on 2nd chance after both tab count and time pass
  assert.deepStrictEqual(
    evaluateReviewEligibility({
      reviewState: snoozed,
      tabOpens: 30,
      activeDaysCount: 5,
      now: t0 + SNOOZE_DURATION_MS,
    }),
    { eligible: true, isSecondChance: true }
  );

  // Second dismiss -> permanent dismissed
  const dismissed = computeNextReviewState('dismiss', snoozed, { tabOpens: 30, now: t0 + SNOOZE_DURATION_MS });
  assert.strictEqual(dismissed.status, 'dismissed');
  assert.strictEqual(dismissed.dismissCount, 2);
  assert.strictEqual(
    evaluateReviewEligibility({ reviewState: dismissed, tabOpens: 999, activeDaysCount: 30, now: t0 + SNOOZE_DURATION_MS * 10 }).reason,
    'terminal'
  );

  // Rate and feedback are terminal immediately
  const rated = computeNextReviewState('rate', null, { tabOpens: 15, now: t0 });
  assert.strictEqual(rated.status, 'rated');
  assert.strictEqual(evaluateReviewEligibility({ reviewState: rated, tabOpens: 999, activeDaysCount: 30 }).reason, 'terminal');

  const feedback = computeNextReviewState('feedback', snoozed, { tabOpens: 30, now: t0 });
  assert.strictEqual(feedback.status, 'feedback');
  assert.strictEqual(evaluateReviewEligibility({ reviewState: feedback, tabOpens: 999, activeDaysCount: 30 }).reason, 'terminal');
});

test('4. Triggers on live taskCompleted event after >= 12 opens & >= 2 active days, never on Day 1 or empty boot', async () => {
  // Day 1 must stay blocked even with >= 12 opens and task completion
  const day1Dual = createDualStorageMocks(
    { [TAB_OPENS_KEY]: 14 },
    { onboardingDone: true }
  );
  const day1Env = createDomEnv({ reducedMotion: true });
  const day1Bus = new EventTarget();
  try {
    const cleanup1 = await initReviewPrompt({
      store: day1Dual.store,
      prefs: day1Dual.prefs,
      eventBus: day1Bus,
      today: () => '2026-12-18',
      calmDelayMs: 0,
      panelCloseDelayMs: 0,
    });
    assert.deepStrictEqual(day1Dual.localData[ACTIVE_DAYS_KEY], ['2026-12-18']);
    day1Bus.dispatchEvent(new CustomEvent('taskCompleted', { detail: { allComplete: false } }));
    await new Promise((r) => setTimeout(r, 15));
    assert.strictEqual(day1Env.doc.querySelector('.review-prompt'), null);
    cleanup1();
  } finally {
    resetReviewPromptStateForTest();
    day1Env.restore();
  }

  const { store, prefs, localData } = createDualStorageMocks(
    {
      [TAB_OPENS_KEY]: 11,
      [ACTIVE_DAYS_KEY]: ['2026-12-17'],
      tasks: [{ id: '1', text: 'Done already', completed: true }],
    },
    { onboardingDone: true }
  );
  const env = createDomEnv({ reducedMotion: true });
  const eventBus = new EventTarget();

  try {
    const cleanup = await initReviewPrompt({
      store,
      prefs,
      eventBus,
      today: () => '2026-12-18',
      calmDelayMs: 0,
      panelCloseDelayMs: 0,
    });

    // Boot incremented 11 -> 12, added second active day, and seeded tasksCompletedCount,
    // yet must NOT pop up randomly on boot below Path B threshold
    assert.strictEqual(localData[TAB_OPENS_KEY], 12);
    assert.deepStrictEqual(localData[ACTIVE_DAYS_KEY], ['2026-12-17', '2026-12-18']);
    assert.strictEqual(localData[TASKS_COMPLETED_KEY], 1);
    assert.strictEqual(env.doc.querySelector('.review-prompt'), null);

    // Trigger live task completion dopamine moment
    eventBus.dispatchEvent(new CustomEvent('taskCompleted', { detail: { allComplete: false } }));
    await new Promise((r) => setTimeout(r, 15));

    const prompt = env.doc.querySelector('.review-prompt');
    assert.ok(prompt, 'Expected review prompt to render after task completion');
    assert.strictEqual(prompt.querySelector('#review-prompt-title').textContent, 'Enjoying Acrylic?');
    assert.strictEqual(prompt.querySelector('.review-prompt-btn-primary').textContent, 'Rate Acrylic');
    assert.strictEqual(prompt.querySelector('.review-prompt-btn-secondary').textContent, 'Maybe later');
    assert.strictEqual(prompt.querySelector('.review-prompt-feedback').textContent, 'Send feedback');
    assert.ok(prompt.querySelector('.review-prompt-icon').children[0]?._rawHtml?.includes('<svg'));

    cleanup();
  } finally {
    resetReviewPromptStateForTest();
    env.restore();
  }
});

test('5. Waits for #tasks-panel close (even for partial completion on desktop) before showing & suppresses if reopened', async () => {
  const { store, prefs } = createDualStorageMocks(
    { [TAB_OPENS_KEY]: 15, [ACTIVE_DAYS_KEY]: ['2026-12-17', '2026-12-18'], [TASKS_COMPLETED_KEY]: 0 },
    { onboardingDone: true }
  );
  const env = createDomEnv({ reducedMotion: true, width: 1280, tasksPanelOpen: true });
  const eventBus = new EventTarget();

  try {
    const cleanup = await initReviewPrompt({
      store,
      prefs,
      eventBus,
      today: () => '2026-12-18',
      calmDelayMs: 0,
      panelCloseDelayMs: 0,
    });

    // Partial completion (allComplete: false) while #tasks-panel is open on desktop
    eventBus.dispatchEvent(new CustomEvent('taskCompleted', { detail: { allComplete: false } }));
    await new Promise((r) => setTimeout(r, 15));

    // Must wait while #tasks-panel.open is open on desktop
    assert.strictEqual(env.doc.querySelector('.review-prompt'), null);

    // Close #tasks-panel and trigger MutationObserver
    env.tasksPanel.classList.remove('open');
    env.mutationObservers.forEach((m) => m.trigger());
    await new Promise((r) => setTimeout(r, 15));

    const prompt = env.doc.querySelector('.review-prompt');
    assert.ok(prompt, 'Expected prompt after Tasks panel closed');

    // Reopening #tasks-panel on desktop suppresses bottom-right prompt immediately
    env.tasksPanel.classList.add('open');
    env.mutationObservers.forEach((m) => m.trigger());
    await new Promise((r) => setTimeout(r, 15));
    assert.strictEqual(prompt.classList.contains('is-suppressed'), true);

    cleanup();
  } finally {
    resetReviewPromptStateForTest();
    env.restore();
  }
});

test('6. Rate Acrylic, Send feedback, and 2nd dismissal persist permanently across sync + local + multi-tab', async () => {
  const { store, prefs, localData, syncData } = createDualStorageMocks(
    { [TAB_OPENS_KEY]: 20, [ACTIVE_DAYS_KEY]: ['2026-12-17', '2026-12-18'], [TASKS_COMPLETED_KEY]: 2 },
    { onboardingDone: true }
  );
  const env = createDomEnv({ reducedMotion: true });
  const eventBus = new EventTarget();
  const openedUrls = [];

  try {
    const cleanup = await initReviewPrompt({
      store,
      prefs,
      eventBus,
      today: () => '2026-12-18',
      calmDelayMs: 0,
      openUrl: (u) => openedUrls.push(u),
      runtimeUrl: 'chrome-extension://test/',
      userAgent: 'Mozilla/5.0 Chrome/130.0.0.0',
    });

    eventBus.dispatchEvent(new CustomEvent('taskCompleted', { detail: { allComplete: false } }));
    await new Promise((r) => setTimeout(r, 15));

    const prompt = env.doc.querySelector('.review-prompt');
    assert.ok(prompt);

    // Click Rate Acrylic
    prompt.querySelector('.review-prompt-btn-primary').click();
    await new Promise((r) => setTimeout(r, 15));

    assert.strictEqual(env.doc.querySelector('.review-prompt'), null);
    assert.strictEqual(syncData[REVIEW_STATE_KEY].status, 'rated');
    assert.strictEqual(localData[REVIEW_STATE_KEY].status, 'rated');
    assert.strictEqual(openedUrls[0], STORE_REVIEW_URLS.chrome);

    // Further task completions must never show again
    eventBus.dispatchEvent(new CustomEvent('taskCompleted', { detail: { allComplete: false } }));
    await new Promise((r) => setTimeout(r, 15));
    assert.strictEqual(env.doc.querySelector('.review-prompt'), null);

    cleanup();
  } finally {
    resetReviewPromptStateForTest();
    env.restore();
  }

  // Test Send feedback + multi-tab sync removal via sync onChange
  const dual2 = createDualStorageMocks(
    {
      [TAB_OPENS_KEY]: 40,
      [ACTIVE_DAYS_KEY]: ['2026-11-01', '2026-12-18'],
      [TASKS_COMPLETED_KEY]: 3,
      [REVIEW_STATE_KEY]: { status: 'snoozed', dismissCount: 1, snoozeUntilTabOpens: 30, snoozeUntil: 1000, updatedAt: 1000 },
    },
    {
      onboardingDone: true,
      [REVIEW_STATE_KEY]: { status: 'snoozed', dismissCount: 1, snoozeUntilTabOpens: 30, snoozeUntil: 1000, updatedAt: 1000 },
    }
  );
  const env2 = createDomEnv({ reducedMotion: true });
  const bus2 = new EventTarget();
  const opened2 = [];

  try {
    const cleanup2 = await initReviewPrompt({
      store: dual2.store,
      prefs: dual2.prefs,
      eventBus: bus2,
      today: () => '2026-12-18',
      calmDelayMs: 0,
      openUrl: (u) => opened2.push(u),
    });

    bus2.dispatchEvent(new CustomEvent('taskCompleted', { detail: { allComplete: false } }));
    await new Promise((r) => setTimeout(r, 15));

    const prompt2 = env2.doc.querySelector('.review-prompt');
    assert.ok(prompt2);
    // 2nd appearance must label secondary button "No thanks"
    assert.strictEqual(prompt2.querySelector('.review-prompt-btn-secondary').textContent, 'No thanks');

    // Simulate another device/tab writing terminal feedback state via sync
    await dual2.prefs.set(REVIEW_STATE_KEY, { status: 'feedback', dismissCount: 1, updatedAt: Date.now() });
    assert.strictEqual(env2.doc.querySelector('.review-prompt'), null);

    cleanup2();
  } finally {
    resetReviewPromptStateForTest();
    env2.restore();
  }

  // Verify feedback URL directly
  const dual3 = createDualStorageMocks(
    { [TAB_OPENS_KEY]: 20, [ACTIVE_DAYS_KEY]: ['2026-12-17', '2026-12-18'], [TASKS_COMPLETED_KEY]: 1 },
    { onboardingDone: true }
  );
  const env3 = createDomEnv({ reducedMotion: true });
  const bus3 = new EventTarget();
  const opened3 = [];
  try {
    const cleanup3 = await initReviewPrompt({
      store: dual3.store,
      prefs: dual3.prefs,
      eventBus: bus3,
      today: () => '2026-12-18',
      calmDelayMs: 0,
      openUrl: (u) => opened3.push(u),
    });
    bus3.dispatchEvent(new CustomEvent('taskCompleted', { detail: { allComplete: false } }));
    await new Promise((r) => setTimeout(r, 15));
    env3.doc.querySelector('.review-prompt-feedback').click();
    await new Promise((r) => setTimeout(r, 15));
    assert.strictEqual(opened3[0], FEEDBACK_FORM_URL);
    assert.strictEqual(dual3.syncData[REVIEW_STATE_KEY].status, 'feedback');
    cleanup3();
  } finally {
    resetReviewPromptStateForTest();
    env3.restore();
  }
});

test('7. Cross-device sync state permanently suppresses fresh/reinstalled local storage', () => {
  const resolved = resolveEffectiveReviewState(
    { status: 'rated', dismissCount: 0, updatedAt: 5000 },
    null
  );
  assert.strictEqual(resolved.status, 'rated');
  assert.strictEqual(normalizeReviewState(resolved).status, 'rated');
});

test('8. Review prompt CSS anchors bottom-right above settings and preserves glassmorphism, .bg-bright, reduced transparency & reduced motion', () => {
  const css = getReviewPromptStyles();
  assert.match(css, /\.review-prompt\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?right:\s*24px;[\s\S]*?bottom:\s*84px;[\s\S]*?width:\s*min\(360px,\s*calc\(100vw - 48px\)\);/);
  assert.match(css, /\.review-prompt\s*\{[\s\S]*?backdrop-filter:\s*blur\(var\(--glass-blur,\s*40px\)\)\s*saturate\(1\.5\);/);
  assert.match(css, /#app-body\.bg-bright\s+\.review-prompt\s*\{[\s\S]*?rgba\(255,\s*255,\s*255,\s*0\.62\)/);
  assert.match(css, /@media\s*\(\s*prefers-reduced-transparency:\s*reduce\s*\)[\s\S]*?backdrop-filter:\s*none;[\s\S]*?#app-body\.bg-bright\s+\.review-prompt/);
  assert.match(css, /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)[\s\S]*?opacity:\s*1\s*!important/);
});

test('9. recordActiveDay deduplicates, validates, and caps at 30 chronological days', () => {
  const many = Array.from({ length: 35 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
  const result = recordActiveDay(['bad-date', ...many, '2026-12-18'], '2026-12-18');
  assert.strictEqual(result.length, 30);
  assert.strictEqual(result[result.length - 1], '2026-12-18');
  assert.strictEqual(result.filter((d) => d === '2026-12-18').length, 1);
});

test('10. Queues themeCustomized / wallpaperApplied / quickLinksCustomized behind open modals and reveals after close', async () => {
  const { store, prefs } = createDualStorageMocks(
    { [TAB_OPENS_KEY]: 12, [ACTIVE_DAYS_KEY]: ['2026-12-17', '2026-12-18'] },
    { onboardingDone: true }
  );
  const env = createDomEnv({ reducedMotion: true });
  const eventBus = new EventTarget();

  try {
    const cleanup = await initReviewPrompt({
      store,
      prefs,
      eventBus,
      today: () => '2026-12-18',
      calmDelayMs: 0,
      panelCloseDelayMs: 0,
    });

    // Settings modal open while themeCustomized fires
    env.body.classList.add('is-settings-open');
    eventBus.dispatchEvent(new CustomEvent('reviewSignal', { detail: { type: 'themeCustomized' } }));
    await new Promise((r) => setTimeout(r, 15));
    assert.strictEqual(env.doc.querySelector('.review-prompt'), null);

    // Close Settings -> prompt reveals
    env.body.classList.remove('is-settings-open');
    env.mutationObservers.forEach((m) => m.trigger());
    await new Promise((r) => setTimeout(r, 15));
    assert.ok(env.doc.querySelector('.review-prompt'), 'Expected prompt after Settings closed');

    cleanup();
  } finally {
    resetReviewPromptStateForTest();
    env.restore();
  }
});

test('11. Pomodoro completion via Store.onChange triggers review prompt once timer transitions to break', async () => {
  const { store, prefs } = createDualStorageMocks(
    {
      [TAB_OPENS_KEY]: 13,
      [ACTIVE_DAYS_KEY]: ['2026-12-17', '2026-12-18'],
      dailyStats: { date: '2026-12-18', count: 0 },
      timerState: { mode: 'pomodoro', isRunning: true, timeLeft: 10, endTime: Date.now() + 10000 },
    },
    { onboardingDone: true }
  );
  const env = createDomEnv({ reducedMotion: true });
  const eventBus = new EventTarget();

  try {
    const cleanup = await initReviewPrompt({
      store,
      prefs,
      eventBus,
      today: () => '2026-12-18',
      calmDelayMs: 0,
      panelCloseDelayMs: 0,
    });

    // Simulate background.js finishing a focus session in two sequential storage writes
    await store.set('dailyStats', { date: '2026-12-18', count: 1 });
    assert.strictEqual(env.doc.querySelector('.review-prompt'), null);

    await store.set('timerState', { mode: 'shortBreak', isRunning: false, timeLeft: 300, endTime: 0 });
    await new Promise((r) => setTimeout(r, 15));

    assert.ok(env.doc.querySelector('.review-prompt'), 'Expected prompt after Pomodoro session completed');
    cleanup();
  } finally {
    resetReviewPromptStateForTest();
    env.restore();
  }
});

test('12. Path B passive loyalist fallback triggers at >= 25 opens & >= 5 active days, silent below', async () => {
  // Below threshold (4 days) -> stays silent on boot
  const below = createDualStorageMocks(
    { [TAB_OPENS_KEY]: 30, [ACTIVE_DAYS_KEY]: ['2026-12-14', '2026-12-15', '2026-12-16'] },
    { onboardingDone: true }
  );
  const envBelow = createDomEnv({ reducedMotion: true });
  try {
    const cleanupBelow = await initReviewPrompt({
      store: below.store,
      prefs: below.prefs,
      eventBus: new EventTarget(),
      today: () => '2026-12-18',
      passiveBootDelayMs: 0,
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.strictEqual(envBelow.doc.querySelector('.review-prompt'), null);
    cleanupBelow();
  } finally {
    resetReviewPromptStateForTest();
    envBelow.restore();
  }

  // Meets Path B (25th open + 5th distinct day) -> triggers on calm boot
  const loyal = createDualStorageMocks(
    { [TAB_OPENS_KEY]: 24, [ACTIVE_DAYS_KEY]: ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'] },
    { onboardingDone: true }
  );
  const envLoyal = createDomEnv({ reducedMotion: true });
  try {
    const cleanupLoyal = await initReviewPrompt({
      store: loyal.store,
      prefs: loyal.prefs,
      eventBus: new EventTarget(),
      today: () => '2026-12-18',
      passiveBootDelayMs: 0,
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.ok(envLoyal.doc.querySelector('.review-prompt'), 'Expected passive loyalist prompt on calm boot');
    cleanupLoyal();
  } finally {
    resetReviewPromptStateForTest();
    envLoyal.restore();
  }
});
