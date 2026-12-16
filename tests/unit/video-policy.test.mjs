import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_MIN_VIEWS,
  PLATFORM_MONTHLY_TOP,
  VIDEO_CATEGORIES,
  VIDEO_CATEGORY_KEYS,
  categoryMaxAgeMs,
  categoryMinViews,
} from '../../lib/video-policy.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const YAML_PATH = path.join(ROOT, 'config', 'video-fetch.yaml');

function yamlBlock(key) {
  const text = fs.readFileSync(YAML_PATH, 'utf8');
  const re = new RegExp(
    `^\\s{2}${key}:\\s*\\n(?:^\\s{4}.+\\n)+`,
    'm',
  );
  const m = text.match(re);
  assert.ok(m, `missing video_categories.${key} in yaml`);
  return m[0];
}

test('VIDEO_CATEGORIES keys match yaml video_categories', () => {
  const text = fs.readFileSync(YAML_PATH, 'utf8');
  for (const key of VIDEO_CATEGORY_KEYS) {
    assert.match(text, new RegExp(`^\\s{2}${key}:`, 'm'), key);
  }
  assert.equal(VIDEO_CATEGORY_KEYS.length, 2);
});

for (const key of VIDEO_CATEGORY_KEYS) {
  test(`${key} constants match config/video-fetch.yaml`, () => {
    const cat = VIDEO_CATEGORIES[key];
    const block = yamlBlock(key);
    assert.match(block, /days:\s*30/);
    assert.match(block, /top_count:\s*3/);
    assert.match(block, /min_views:\s*10000/);
    assert.equal(cat.days, 30);
    assert.equal(cat.top_count, 3);
    assert.equal(cat.min_views, 10_000);
    assert.equal(categoryMinViews(key), 10_000);
    assert.equal(categoryMaxAgeMs(key), 30 * 24 * 60 * 60 * 1000);
  });
}

test('defaults align with yaml search_sources min_views', () => {
  const text = fs.readFileSync(YAML_PATH, 'utf8');
  assert.match(text, /min_views:\s*10000/);
  assert.equal(DEFAULT_MIN_VIEWS, 10_000);
  assert.equal(PLATFORM_MONTHLY_TOP, 3);
});

test('legacy 100d window still available for historical batches', () => {
  assert.equal(categoryMaxAgeMs('bilibili_recent_100d'), 100 * 24 * 60 * 60 * 1000);
  assert.equal(categoryMinViews('bilibili_recent_100d'), DEFAULT_MIN_VIEWS);
});