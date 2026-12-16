/**
 * app.js 只做启动；导航 / 搜索在 lib/ 中。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withAppModules(scripts) {
  const core = 'lib/core.js';
  const extras = ['lib/navigation.js', 'lib/search.js'];
  const out = scripts.filter((s) => s !== core && !extras.includes(s));
  if (scripts.includes('app.js')) {
    const i = out.indexOf('app.js');
    out.splice(i, 0, ...extras);
  }
  if (!out.includes(core)) out.unshift(core);
  return out;
}

test('withAppModules inserts core then navigation and search before app.js', () => {
  assert.deepEqual(withAppModules(['lib/link-guard.js', 'ux.js', 'app.js']), [
    'lib/core.js',
    'lib/link-guard.js',
    'ux.js',
    'lib/navigation.js',
    'lib/search.js',
    'app.js',
  ]);
});

test('lib/core.js exposes BioAI helpers', () => {
  const src = readFileSync(path.join(ROOT, 'lib/core.js'), 'utf8');
  assert.match(src, /BioAI\.siteBase/);
  assert.match(src, /BioAI\.resolveAssetUrl/);
  assert.match(src, /BioAI\.escapeHtml/);
});

test('app.js only boots navigation and search', () => {
  const src = readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.match(src, /initNavigation/);
  assert.match(src, /initSearch/);
  assert.doesNotMatch(src, /function showSection/);
  assert.doesNotMatch(src, /function initSearchWrap/);
});

test('page TOC skips visually-hidden headings', () => {
  const src = readFileSync(path.join(ROOT, 'ux.js'), 'utf8');
  assert.match(src, /function collectHeadings/);
  assert.match(src, /visually-hidden/);
});

test('navigation and search libs expose init hooks', () => {
  const nav = readFileSync(path.join(ROOT, 'lib/navigation.js'), 'utf8');
  const search = readFileSync(path.join(ROOT, 'lib/search.js'), 'utf8');
  assert.match(nav, /BioAI\.initNavigation/);
  assert.match(nav, /window\.showSection/);
  assert.match(search, /BioAI\.initSearch/);
  assert.match(search, /bindSearchHotkey/);
  assert.match(search, /ask-knowledge/);
});
