import test from 'node:test';
import assert from 'node:assert';
import {
  RELEASE_NOTES,
  getReleaseNotes,
  getWhatsNewNotes,
  resolveInstalledUpdateState,
  evaluateUpdateBannerState,
} from '../modules/release-notes.js';
import {
  initUpdateBanner,
  getUpdateBannerStyles,
  resetUpdateBannerStateForTest,
} from '../modules/update-banner.js';
import { openWhatsNew } from '../modules/whats-new.js';

function createStorageMock(initial = {}) {
  const data = { ...initial };
  const listeners = new Set();

  const localApi = {
    async get(keys) {
      if (keys == null) return { ...data };
      if (typeof keys === 'string') {
        return keys in data ? { [keys]: data[keys] } : {};
      }
      if (Array.isArray(keys)) {
        const out = {};
        for (const k of keys) {
          if (k in data) out[k] = data[k];
        }
        return out;
      }
      const out = {};
      for (const [k, def] of Object.entries(keys)) {
        out[k] = k in data ? data[k] : def;
      }
      return out;
    },
    async set(obj) {
      const changes = {};
      for (const [k, v] of Object.entries(obj)) {
        const oldValue = data[k];
        data[k] = v;
        changes[k] = { oldValue, newValue: v };
      }
      for (const fn of [...listeners]) {
        fn(changes, 'local');
      }
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const changes = {};
      for (const k of list) {
        if (k in data) {
          changes[k] = { oldValue: data[k], newValue: undefined };
          delete data[k];
        }
      }
      for (const fn of [...listeners]) {
        fn(changes, 'local');
      }
    },
    onChanged: {
      addListener(fn) { listeners.add(fn); },
      removeListener(fn) { listeners.delete(fn); },
    },
  };

  return { data, localApi, listeners };
}

function createStoreWrapper(storageMock) {
  return {
    async get(key, fallback = null) {
      const res = await storageMock.localApi.get(key);
      return res[key] ?? fallback;
    },
    async set(key, value) {
      await storageMock.localApi.set({ [key]: value });
    },
    async setMany(obj) {
      await storageMock.localApi.set(obj);
    },
    onChange(cb) {
      const handler = (changes) => {
        const flat = {};
        for (const k of Object.keys(changes)) {
          flat[k] = changes[k].newValue;
        }
        cb(flat);
      };
      storageMock.localApi.onChanged.addListener(handler);
      return () => storageMock.localApi.onChanged.removeListener(handler);
    },
  };
}

function createDomEnv({ reducedMotion = false } = {}) {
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

    set innerHTML(val) {
      this._innerHTML = String(val);
    }
    get innerHTML() {
      return this._innerHTML || '';
    }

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
      child.isConnected = this.isConnected;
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
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    dispatchEvent(event) {
      const ev = event || {};
      ev.target = ev.target || this;
      ev.preventDefault = ev.preventDefault || (() => {});
      ev.stopPropagation = ev.stopPropagation || (() => {});
      for (const fn of [...(this._listeners.get(ev.type) || [])]) {
        fn(ev);
      }
    }

    click() {
      this.dispatchEvent({ type: 'click' });
    }

    focus() {
      doc.activeElement = this;
    }

    contains(node) {
      if (node === this) return true;
      return this.children.some((c) => c.contains(node));
    }

    getBoundingClientRect() {
      return { left: 24, top: 24, right: 364, bottom: 200, width: 340, height: 176 };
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
  mount.id = 'update-banner-mount';
  body.appendChild(mount);

  const docListeners = new Map();
  const winListeners = new Map();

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
    removeEventListener: (type, fn) => {
      docListeners.get(type)?.delete(fn);
    },
    dispatchEvent: (ev) => {
      ev.preventDefault = ev.preventDefault || (() => {});
      ev.stopPropagation = ev.stopPropagation || (() => {});
      for (const fn of [...(docListeners.get(ev.type) || [])]) fn(ev);
    },
  };

  const win = {
    innerWidth: 1280,
    innerHeight: 800,
    matchMedia: (q) => ({
      matches: q.includes('prefers-reduced-motion: reduce') ? reducedMotion : false,
    }),
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    addEventListener: (type, fn) => {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      winListeners.get(type)?.delete(fn);
    },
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
    observe() {}
    disconnect() {}
  };

  return {
    doc,
    win,
    body,
    mount,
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

test('1. Fresh installation does not display an update announcement', async () => {
  const storage = createStorageMock();
  const store = createStoreWrapper(storage);
  const env = createDomEnv();

  try {
    const installPatch = resolveInstalledUpdateState({ reason: 'install' }, '1.3.2', {});
    assert.deepStrictEqual(installPatch, {
      acrylicUpdateReady: null,
      acrylicUpdateDismissedVersion: '1.3.2',
    });
    await storage.localApi.set(installPatch);

    const cleanup = await initUpdateBanner({ store, currentVersion: '1.3.2', bootDelayMs: 0 });
    assert.strictEqual(env.doc.querySelector('.update-banner'), null);
    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('2. v1.2.4 -> v1.3.2 triggers announcement immediately in background onInstalled before downstream work', async () => {
  const storage = createStorageMock({
    quickLinks: [{ id: '1', title: 'GitHub', url: 'https://github.com' }],
    tasks: [{ id: 't1', text: 'Existing task', done: false }],
    dailyStats: { date: '2026-12-07', count: 2 },
  });

  const installedListeners = [];
  const callOrder = [];
  const prevChrome = globalThis.chrome;

  globalThis.chrome = {
    runtime: {
      id: 'test-ext-id',
      getManifest: () => ({ version: '1.3.2' }),
      onInstalled: { addListener: (fn) => installedListeners.push(fn) },
      onStartup: { addListener: () => {} },
      onMessage: { addListener: () => {} },
      setUninstallURL: () => {},
    },
    storage: {
      local: {
        async get(keys) {
          return storage.localApi.get(keys);
        },
        async set(obj) {
          if ('acrylicUpdateReady' in obj) callOrder.push('acrylicUpdateReady');
          if ('timerState' in obj) callOrder.push('pomodoroState');
          return storage.localApi.set(obj);
        },
      },
    },
    alarms: {
      onAlarm: { addListener: () => {} },
      async create() { callOrder.push('alarms.create'); },
    },
    contextMenus: {
      onClicked: { addListener: () => {} },
      async removeAll() { throw new Error('Simulated downstream failure'); },
      create() {},
    },
    notifications: { onButtonClicked: { addListener: () => {} } },
    declarativeNetRequest: {
      async updateDynamicRules() {},
    },
    permissions: {
      async contains() {
        callOrder.push('syncYouTubeRule');
        return false;
      },
    },
  };

  try {
    await import(`../background.js?t=${Date.now()}`);
    assert.strictEqual(installedListeners.length, 1);

    callOrder.length = 0;
    await installedListeners[0]({ reason: 'update', previousVersion: '1.2.4' });

    assert.strictEqual(callOrder[0], 'acrylicUpdateReady');
    assert.strictEqual(storage.data.acrylicUpdateReady?.version, '1.3.2');
    assert.strictEqual(storage.data.acrylicUpdateReady?.previousVersion, '1.2.4');
    assert.deepStrictEqual(storage.data.quickLinks, [{ id: '1', title: 'GitHub', url: 'https://github.com' }]);
    assert.deepStrictEqual(storage.data.tasks, [{ id: 't1', text: 'Existing task', done: false }]);
  } finally {
    globalThis.chrome = prevChrome;
  }
});

test('3. Missing notification data does not silently erase a valid upgrade state', async () => {
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.3.2', previousVersion: '1.2.4', timestamp: 12345 },
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv();

  try {
    const decision = evaluateUpdateBannerState({
      updateData: storage.data.acrylicUpdateReady,
      dismissedVersion: undefined,
      currentVersion: '1.3.2',
      releaseNotes: {},
    });
    assert.strictEqual(decision.action, 'preserve-missing');

    const cleanup = await initUpdateBanner({
      store,
      currentVersion: '1.3.2',
      releaseNotes: {},
      bootDelayMs: 0,
    });

    assert.strictEqual(env.doc.querySelector('.update-banner'), null);
    assert.deepStrictEqual(storage.data.acrylicUpdateReady, {
      version: '1.3.2',
      previousVersion: '1.2.4',
      timestamp: 12345,
    });
    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('4. Dismissal persists by version and clears pending update flag', async () => {
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.3.2', previousVersion: '1.2.4', timestamp: Date.now() },
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv({ reducedMotion: true });

  try {
    const cleanup = await initUpdateBanner({ store, currentVersion: '1.3.2', bootDelayMs: 0 });
    const banner = env.doc.querySelector('.update-banner');
    assert.ok(banner, 'Expected update banner to render');

    const dismissBtn = banner.querySelector('.update-banner-btn-dismiss');
    dismissBtn.click();
    await new Promise((r) => setTimeout(r, 10));

    assert.strictEqual(storage.data.acrylicUpdateReady, null);
    assert.strictEqual(storage.data.acrylicUpdateDismissedVersion, '1.3.2');
    assert.ok(Number.isFinite(storage.data.acrylicLastUpdateBannerDismissedAt) && storage.data.acrylicLastUpdateBannerDismissedAt > 0);
    assert.strictEqual(env.doc.querySelector('.update-banner'), null);
    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('5. Previously dismissed releases do not reappear', async () => {
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.3.2', previousVersion: '1.2.4', timestamp: Date.now() },
    acrylicUpdateDismissedVersion: '1.3.2',
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv();

  try {
    const reinstallUpdate = resolveInstalledUpdateState(
      { reason: 'update', previousVersion: '1.2.4' },
      '1.3.2',
      { acrylicUpdateDismissedVersion: '1.3.2' }
    );
    assert.deepStrictEqual(reinstallUpdate, { acrylicUpdateReady: null });

    const cleanup = await initUpdateBanner({ store, currentVersion: '1.3.2', bootDelayMs: 0 });
    assert.strictEqual(env.doc.querySelector('.update-banner'), null);
    assert.strictEqual(storage.data.acrylicUpdateReady, null);
    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('6. Multi-tab dismissal synchronization removes banner across tabs via Store.onChange', async () => {
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.3.2', previousVersion: '1.2.4', timestamp: Date.now() },
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv({ reducedMotion: true });

  try {
    const cleanup = await initUpdateBanner({ store, currentVersion: '1.3.2', bootDelayMs: 0 });
    assert.ok(env.doc.querySelector('.update-banner'), 'Tab B should display banner initially');

    // Simulate Tab A dismissing the announcement in shared local storage
    await store.setMany({
      acrylicUpdateReady: null,
      acrylicUpdateDismissedVersion: '1.3.2',
    });

    assert.strictEqual(env.doc.querySelector('.update-banner'), null);
    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('7. New Tabs opened immediately after update discover late-arriving state without duplicates', async () => {
  const storage = createStorageMock();
  const store = createStoreWrapper(storage);
  const env = createDomEnv();

  try {
    const cleanup = await initUpdateBanner({ store, currentVersion: '1.3.2', bootDelayMs: 0 });
    assert.strictEqual(env.doc.querySelector('.update-banner'), null);

    // Simulate onInstalled completing slightly after New Tab opened
    await store.set('acrylicUpdateReady', {
      version: '1.3.2',
      previousVersion: '1.2.4',
      timestamp: Date.now(),
    });
    await new Promise((r) => setTimeout(r, 15));

    assert.strictEqual(env.doc.querySelectorAll('.update-banner').length, 1);

    // Duplicate storage write should not create a second banner
    await store.set('acrylicUpdateReady', {
      version: '1.3.2',
      previousVersion: '1.2.4',
      timestamp: Date.now() + 1,
    });
    await new Promise((r) => setTimeout(r, 15));

    assert.strictEqual(env.doc.querySelectorAll('.update-banner').length, 1);
    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('8. What\'s New uses the same current-version release information as the update banner', async () => {
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.3.2', previousVersion: '1.2.4', timestamp: Date.now() },
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv({ reducedMotion: true });
  const prevChrome = globalThis.chrome;
  globalThis.chrome = { runtime: { getManifest: () => ({ version: '1.3.2' }) } };

  try {
    let openedOverlay = null;
    const cleanup = await initUpdateBanner({
      store,
      currentVersion: '1.3.2',
      bootDelayMs: 0,
      openWhatsNew: (opts) => {
        openedOverlay = openWhatsNew(opts);
        return openedOverlay;
      },
    });

    const banner = env.doc.querySelector('.update-banner');
    assert.ok(banner);
    const whatsNewBtn = banner.querySelector('.update-banner-btn-primary');
    whatsNewBtn.click();
    await new Promise((r) => setTimeout(r, 15));

    assert.ok(openedOverlay, 'Expected What\'s New modal to open');
    const versionBadge = openedOverlay.querySelector('.whats-new-version');
    assert.strictEqual(versionBadge.textContent, 'v1.3.2');

    const renderedItems = openedOverlay.querySelectorAll('.whats-new-item-text').map((n) => n.textContent);
    const authoritativeItems = getWhatsNewNotes('1.3.2').items.map((i) => i.text);
    assert.deepStrictEqual(renderedItems, authoritativeItems);
    assert.strictEqual(storage.data.acrylicUpdateDismissedVersion, '1.3.2');

    cleanup();
    openedOverlay.remove();
  } finally {
    globalThis.chrome = prevChrome;
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('9. Reduced-motion visibility guarantees opacity 1 and immediate non-blocking removal', async () => {
  const css = getUpdateBannerStyles();
  assert.match(css, /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)[\s\S]*?opacity:\s*1\s*!important/);

  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.3.2', previousVersion: '1.2.4', timestamp: Date.now() },
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv({ reducedMotion: true });

  try {
    const cleanup = await initUpdateBanner({ store, currentVersion: '1.3.2', bootDelayMs: 0 });
    const banner = env.doc.querySelector('.update-banner');
    assert.ok(banner);

    // Escape dismisses cleanly and removes node immediately in reduced-motion mode
    env.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
    await new Promise((r) => setTimeout(r, 10));

    assert.strictEqual(env.doc.querySelector('.update-banner'), null);
    assert.strictEqual(storage.data.acrylicUpdateDismissedVersion, '1.3.2');
    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('10. Existing v1.2.4 storage compatibility & stale state cleanup without migration', async () => {
  // Legacy v1.2.4 storage: no acrylicUpdateDismissedVersion, stale 1.2.4 pending flag
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.2.4', previousVersion: '1.1.3', timestamp: 1000 },
    quickLinks: [{ id: 'q1', title: 'Docs', url: 'https://example.com' }],
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv();

  try {
    // Stale 1.2.4 notification on a 1.3.2 installation is cleared without triggering false banner
    const staleEval = evaluateUpdateBannerState({
      updateData: storage.data.acrylicUpdateReady,
      dismissedVersion: storage.data.acrylicUpdateDismissedVersion,
      currentVersion: '1.3.2',
    });
    assert.strictEqual(staleEval.action, 'clear-stale');
    assert.strictEqual(staleEval.reason, 'version-mismatch');

    const cleanup = await initUpdateBanner({ store, currentVersion: '1.3.2', bootDelayMs: 0 });
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(env.doc.querySelector('.update-banner'), null);
    assert.strictEqual(storage.data.acrylicUpdateReady, null);

    // Subsequent genuine upgrade from 1.2.4 -> 1.3.2 succeeds cleanly
    const patch = resolveInstalledUpdateState(
      { reason: 'update', previousVersion: '1.2.4' },
      '1.3.2',
      storage.data
    );
    await store.setMany(patch);
    await new Promise((r) => setTimeout(r, 15));

    assert.strictEqual(env.doc.querySelectorAll('.update-banner').length, 1);
    assert.deepStrictEqual(storage.data.quickLinks, [{ id: 'q1', title: 'Docs', url: 'https://example.com' }]);
    assert.ok(getReleaseNotes('1.3.2')?.highlights?.length === 3);
    assert.strictEqual(RELEASE_NOTES['1.3.2'].title, 'Acrylic v1.3.2 is here!');
    assert.strictEqual(RELEASE_NOTES['1.3.2'].heading, 'Acrylic 1.3.2');
    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('11. Structured highlights render clean heading, monochrome SVG icons, and no eyebrow/badge', async () => {
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.3.2', previousVersion: '1.2.4', timestamp: Date.now() },
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv();

  try {
    const cleanup = await initUpdateBanner({ store, currentVersion: '1.3.2', bootDelayMs: 0 });
    const banner = env.doc.querySelector('.update-banner');
    assert.ok(banner, 'Expected update banner to render');

    assert.strictEqual(banner.querySelector('.update-banner-eyebrow'), null);
    assert.strictEqual(banner.querySelector('.update-banner-badge'), null);
    assert.strictEqual(banner.querySelector('.update-banner-accent'), null);

    const headingEl = banner.querySelector('#update-banner-title');
    assert.strictEqual(headingEl.textContent, 'Acrylic 1.3.2');

    const rows = banner.querySelectorAll('.update-banner-item');
    assert.strictEqual(rows.length, 3);

    rows.forEach((row, idx) => {
      const expected = RELEASE_NOTES['1.3.2'].highlights[idx];
      const iconEl = row.querySelector('.update-banner-item-icon');
      const titleEl = row.querySelector('.update-banner-item-title');
      const descEl = row.querySelector('.update-banner-item-desc');

      assert.ok(iconEl, 'Expected icon container');
      assert.strictEqual(iconEl.classList.contains('is-legacy-icon'), false);
      assert.ok(iconEl.children[0]?._rawHtml?.includes('<svg'), 'Expected SVG icon injected via safeInject');
      assert.strictEqual(titleEl.textContent, expected.title);
      assert.strictEqual(descEl.textContent, expected.description);
    });

    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('12. Legacy { icon, text } release entries remain compatible without heading or iconKey', async () => {
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.1.3', previousVersion: '1.1.1', timestamp: Date.now() },
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv();

  try {
    const cleanup = await initUpdateBanner({ store, currentVersion: '1.1.3', bootDelayMs: 0 });
    const banner = env.doc.querySelector('.update-banner');
    assert.ok(banner, 'Expected legacy release banner to render');

    assert.strictEqual(banner.querySelector('#update-banner-title').textContent, 'Acrylic v1.1.3 is here!');

    const rows = banner.querySelectorAll('.update-banner-item');
    assert.strictEqual(rows.length, 3);
    rows.forEach((row, idx) => {
      const expected = RELEASE_NOTES['1.1.3'].highlights[idx];
      const iconEl = row.querySelector('.update-banner-item-icon');
      const textEl = row.querySelector('.update-banner-item-text');
      assert.strictEqual(iconEl.classList.contains('is-legacy-icon'), true);
      assert.strictEqual(iconEl.textContent, expected.icon);
      assert.strictEqual(textEl.textContent, expected.text);
    });

    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('13. Unknown iconKey and missing icon fall back safely to default monochrome SVG', async () => {
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '2.0.0', previousVersion: '1.3.2', timestamp: Date.now() },
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv();

  const customNotes = {
    '2.0.0': {
      heading: 'Acrylic 2.0.0',
      subtitle: 'Refined release structure.',
      highlights: [
        { iconKey: 'nonexistent-icon', title: 'Unknown Key', description: 'Should use default SVG.' },
        { title: 'Missing Icon', description: 'Should also use default SVG.' },
      ],
    },
  };

  try {
    const cleanup = await initUpdateBanner({
      store,
      currentVersion: '2.0.0',
      releaseNotes: customNotes,
      bootDelayMs: 0,
    });
    const banner = env.doc.querySelector('.update-banner');
    assert.ok(banner);

    const icons = banner.querySelectorAll('.update-banner-item-icon');
    assert.strictEqual(icons.length, 2);
    icons.forEach((iconEl) => {
      assert.strictEqual(iconEl.classList.contains('is-legacy-icon'), false);
      assert.ok(iconEl.children[0]?._rawHtml?.includes('<svg'), 'Expected default SVG fallback');
      assert.ok(iconEl.children[0]?._rawHtml?.includes('M12 3l1.8 4.2'), 'Expected sparkles default SVG path');
    });

    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});

test('14. Glass container, bright wallpaper, reduced transparency, and refined transitions are preserved', async () => {
  const css = getUpdateBannerStyles();

  // Positioning & glassmorphism container preserved
  assert.match(css, /\.update-banner\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?top:\s*24px;[\s\S]*?left:\s*24px;[\s\S]*?width:\s*min\(420px,\s*calc\(100vw - 48px\)\);/);
  assert.match(css, /\.update-banner\s*\{[\s\S]*?backdrop-filter:\s*blur\(var\(--glass-blur,\s*40px\)\)\s*saturate\(1\.5\);/);

  // Refined entrance & upward exit transitions
  assert.match(css, /@keyframes\s+update-banner-in[\s\S]*?translate3d\(0,\s*10px,\s*0\)\s*scale\(0\.985\)/);
  assert.match(css, /@keyframes\s+update-banner-out[\s\S]*?translate3d\(0,\s*-8px,\s*0\)\s*scale\(0\.982\)/);

  // Bright wallpaper adaptation & reduced transparency
  assert.match(css, /#app-body\.bg-bright\s+\.update-banner\s*\{[\s\S]*?rgba\(255,\s*255,\s*255,\s*0\.62\)/);
  assert.match(css, /#app-body\.bg-bright\s+\.update-banner-item\s*\{[\s\S]*?border-bottom-color:\s*rgba\(15,\s*23,\s*42,\s*0\.09\)/);
  assert.match(css, /@media\s*\(\s*prefers-reduced-transparency:\s*reduce\s*\)[\s\S]*?backdrop-filter:\s*none;[\s\S]*?#app-body\.bg-bright\s+\.update-banner/);

  // Suppressed banner dismisses immediately without flickering back into view
  const storage = createStorageMock({
    acrylicUpdateReady: { version: '1.3.2', previousVersion: '1.2.4', timestamp: Date.now() },
  });
  const store = createStoreWrapper(storage);
  const env = createDomEnv();

  try {
    const cleanup = await initUpdateBanner({ store, currentVersion: '1.3.2', bootDelayMs: 0 });
    const banner = env.doc.querySelector('.update-banner');
    assert.ok(banner);
    banner.classList.add('is-suppressed');
    banner.querySelector('.update-banner-close').click();
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(env.doc.querySelector('.update-banner'), null);
    assert.strictEqual(storage.data.acrylicUpdateDismissedVersion, '1.3.2');
    cleanup();
  } finally {
    resetUpdateBannerStateForTest();
    env.restore();
  }
});
