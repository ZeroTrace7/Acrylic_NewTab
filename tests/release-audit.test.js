import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  sanitizeUrl,
  isValidUrl,
  isValidSearchUrl,
  getDomain,
  getFriendlyName,
} from '../modules/utils.js';
import { Prefs, Store, getLocalDateString } from '../modules/storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function collectRuntimeFiles() {
  const dirs = ['.', 'modules', 'panels', 'settings', 'onboarding', 'css', '_locales/en'];
  const exts = new Set(['.js', '.css', '.html', '.json']);
  const out = [];
  for (const d of dirs) {
    const fullDir = d === '.' ? ROOT : path.join(ROOT, d);
    if (!fs.existsSync(fullDir)) continue;
    for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
      if (entry.isFile() && exts.has(path.extname(entry.name))) {
        out.push(d === '.' ? entry.name : path.join(d, entry.name));
      }
    }
  }
  return out;
}

test('manifests and locale metadata are valid and synchronized at 1.3.3', () => {
  const chromeManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const firefoxManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest_firefox.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const messages = JSON.parse(fs.readFileSync(path.join(ROOT, '_locales/en/messages.json'), 'utf8'));

  assert.strictEqual(chromeManifest.manifest_version, 3);
  assert.strictEqual(chromeManifest.version, '1.3.3');
  assert.strictEqual(firefoxManifest.version, '1.3.3');
  assert.strictEqual(pkg.version, '1.3.3');
  assert.strictEqual(chromeManifest.name, '__MSG_extName__');
  assert.strictEqual(chromeManifest.description, '__MSG_extDescription__');
  assert.strictEqual(firefoxManifest.name, '__MSG_extName__');
  assert.strictEqual(firefoxManifest.description, '__MSG_extDescription__');

  assert.ok(messages.extName?.message?.length > 0);
  assert.ok(messages.extDescription?.message?.length > 0);
  assert.ok(messages.extDescription.message.length <= 132, 'Chrome manifest description exceeds 132 chars');

  assert.ok(!chromeManifest.permissions.includes('search'));
  assert.ok(!chromeManifest.optional_permissions.includes('search'));
  assert.ok(!firefoxManifest.permissions.includes('search'));
});

test('all runtime relative imports and referenced assets exist', () => {
  const runtimeFiles = collectRuntimeFiles();
  const importRe = /(?:import\s+[\s\S]*?\s+from\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\))/g;
  const assetRe = /(?:icons|sounds)\/[A-Za-z0-9_.-]+|icon-paths\.json/g;

  for (const rel of runtimeFiles) {
    const abs = path.join(ROOT, rel);
    const content = fs.readFileSync(abs, 'utf8');

    if (rel.endsWith('.js')) {
      let m;
      while ((m = importRe.exec(content)) !== null) {
        const spec = m[1] || m[2];
        if (spec.startsWith('.')) {
          const target = path.resolve(path.dirname(abs), spec);
          assert.ok(fs.existsSync(target), `Broken import in ${rel}: ${spec}`);
        }
      }
    }

    const assetMatches = content.match(assetRe) || [];
    for (const asset of assetMatches) {
      assert.ok(fs.existsSync(path.join(ROOT, asset)), `Missing asset referenced in ${rel}: ${asset}`);
    }
  }
});

test('quicklinks preset library and theme CSS selectors are complete', () => {
  const iconPaths = JSON.parse(fs.readFileSync(path.join(ROOT, 'icon-paths.json'), 'utf8'));
  const qlSrc = fs.readFileSync(path.join(ROOT, 'modules/quicklinks.js'), 'utf8');
  const libMatch = qlSrc.match(/const QUICK_LIBRARY = \[([\s\S]*?)\];/);
  assert.ok(libMatch);
  const keys = [...libMatch[1].matchAll(/key:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.strictEqual(keys.length, 50);
  for (const key of keys) {
    assert.ok(key in iconPaths, `Missing icon-paths.json entry for QUICK_LIBRARY key: ${key}`);
  }

  const bgSrc = fs.readFileSync(path.join(ROOT, 'modules/background.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'newtab.css'), 'utf8');
  const themes = [...bgSrc.matchAll(/\{\s*id:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.strictEqual(themes.length, 8);
  for (const id of themes) {
    assert.ok(cssSrc.includes(`#app-body.theme-${id}`), `Missing theme selector #app-body.theme-${id}`);
  }
});

test('utils URL validation and friendly name parsing handle edge cases', () => {
  assert.strictEqual(sanitizeUrl('example.com'), 'https://example.com');
  assert.strictEqual(sanitizeUrl('http://localhost:8080'), 'http://localhost:8080');
  assert.strictEqual(isValidUrl('https://example.com'), true);
  assert.strictEqual(isValidUrl('http://localhost:8080'), true);
  assert.strictEqual(isValidUrl('javascript:alert(1)'), false);
  assert.strictEqual(isValidSearchUrl('https://localhost'), false);
  assert.strictEqual(isValidSearchUrl('https://example.com'), true);
  assert.strictEqual(getDomain('https://sub.example.com/path'), 'sub.example.com');
  assert.strictEqual(getFriendlyName('192.168.1.1'), '192');
  assert.strictEqual(getFriendlyName('https://github.com/ZeroTrace7'), 'Github');
});

test('Store.getDailyStats is read-only and Prefs has zero Pro/telemetry defaults', async () => {
  assert.strictEqual(Prefs.defaults.theme, 'carbon');
  assert.strictEqual(Prefs.defaults.searchHistory, false);
  assert.strictEqual('isPro' in Prefs.defaults, false);

  const today = getLocalDateString();
  let setCalled = false;
  const prevChrome = globalThis.chrome;
  globalThis.chrome = {
    storage: {
      local: {
        async get() {
          return { dailyStats: { date: '2026-01-01', count: 5 } };
        },
        async set() {
          setCalled = true;
        },
      },
    },
  };

  try {
    const stats = await Store.getDailyStats();
    assert.deepStrictEqual(stats, { date: today, count: 0 });
    assert.strictEqual(setCalled, false);
  } finally {
    globalThis.chrome = prevChrome;
  }
});

test('release-notes defines authoritative v1.3.3 & v1.3.2 notes and runtime files have zero mojibake or unavailable feature copy', () => {
  const notesSrc = fs.readFileSync(path.join(ROOT, 'modules/release-notes.js'), 'utf8');
  assert.match(notesSrc, /'1\.3\.2':\s*\{/);
  assert.match(notesSrc, /'1\.3\.3':\s*\{/);

  const bannerSrc = fs.readFileSync(path.join(ROOT, 'modules/update-banner.js'), 'utf8');
  const reviewSrc = fs.readFileSync(path.join(ROOT, 'modules/review-prompt.js'), 'utf8');
  const whatsNewSrc = fs.readFileSync(path.join(ROOT, 'modules/whats-new.js'), 'utf8');
  const settingsSrc = fs.readFileSync(path.join(ROOT, 'settings/settings.js'), 'utf8');
  assert.match(settingsSrc, /openWhatsNew/);
  assert.doesNotMatch(settingsSrc, /const CHANGELOG\s*=/);

  const disallowedCopy = /Clipboard History|Search History|rich text|ambient soundscape|ambient sounds|browser's default search engine|default search engine/i;
  assert.doesNotMatch(notesSrc, disallowedCopy);
  assert.doesNotMatch(bannerSrc, disallowedCopy);
  assert.doesNotMatch(reviewSrc, disallowedCopy);
  assert.doesNotMatch(whatsNewSrc, disallowedCopy);

  // User-facing release notes must never expose internal/dev jargon or meta-UX prompt copy
  const disallowedUserFacingNotesCopy = /(?:review|rating)\s+prompt|release\s+banner|viewport|zero-nag|organic\s+review/i;
  assert.doesNotMatch(
    notesSrc,
    disallowedUserFacingNotesCopy,
    'modules/release-notes.js must stay user-facing (no dev jargon or review/rating prompt mentions)'
  );

  const cwsPath = path.join(ROOT, 'store/cws_long_description.txt');
  if (fs.existsSync(cwsPath)) {
    const cwsDesc = fs.readFileSync(cwsPath, 'utf8');
    assert.doesNotMatch(cwsDesc, disallowedCopy);
  }

  const mojibakeRe = /\u00f0\u0178|\u00e2\u20ac\u00a2|\u00e2\u20ac|\u00e2\u2020|\u00c2\u00b7|\u00e2\u00ad|\u00e2\u201d/;
  for (const rel of collectRuntimeFiles()) {
    if (!rel.endsWith('.js')) continue;
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.doesNotMatch(src, mojibakeRe, `Mojibake detected in ${rel}`);
  }
});
