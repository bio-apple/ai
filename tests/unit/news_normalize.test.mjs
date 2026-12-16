import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  dedupeNewsItems,
  normalizeNewsTitle,
  stripTrailingSource,
} from '../../lib/news-normalize.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const fixtures = JSON.parse(
  readFileSync(path.join(ROOT, 'tests/fixtures/news-normalize.json'), 'utf8'),
);

test('normalizeNewsTitle matches fixture vectors', () => {
  for (const row of fixtures.normalize_news_title) {
    assert.equal(normalizeNewsTitle(row.title), row.expected, row.title);
  }
});

test('stripTrailingSource matches fixture vectors', () => {
  for (const row of fixtures.strip_trailing_source) {
    assert.equal(
      stripTrailingSource(row.title, row.source ?? ''),
      row.expected,
      JSON.stringify(row),
    );
  }
});

test('dedupeNewsItems matches fixture vectors', () => {
  for (const row of fixtures.dedupe_news_items) {
    const out = dedupeNewsItems(row.items);
    assert.equal(out.length, row.expected.length, row.label);
    for (let i = 0; i < row.expected.length; i += 1) {
      assert.equal(out[i].title, row.expected[i].title, row.label);
      assert.equal(out[i].url, row.expected[i].url, row.label);
    }
  }
});
