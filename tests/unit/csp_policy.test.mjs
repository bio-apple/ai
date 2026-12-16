import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { mock } from 'node:test';
import { buildCspPolicy } from '../../src/lib/csp-policy.mjs';

test('buildCspPolicy includes stricter XSS directives', () => {
  const csp = buildCspPolicy();
  assert.match(csp, /script-src-attr 'none'/);
  assert.match(csp, /frame-src 'none'/);
  assert.match(csp, /worker-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
});

test('buildCspPolicy for meta omits frame-ancestors', () => {
  const meta = buildCspPolicy({ forMeta: true });
  assert.doesNotMatch(meta, /frame-ancestors/);
  assert.match(meta, /script-src-attr 'none'/);
});

test('buildCspPolicy allows nested workers.dev sync API from env', () => {
  const prev = process.env.VIDEO_SYNC_API_URL;
  process.env.VIDEO_SYNC_API_URL = 'https://bioai-video-sync.fanyucai3.workers.dev';
  try {
    const csp = buildCspPolicy({ forMeta: true });
    assert.match(csp, /https:\/\/bioai-video-sync\.fanyucai3\.workers\.dev/);
    assert.match(csp, /https:\/\/\*\.fanyucai3\.workers\.dev/);
  } finally {
    if (prev === undefined) delete process.env.VIDEO_SYNC_API_URL;
    else process.env.VIDEO_SYNC_API_URL = prev;
  }
});

test('buildCspPolicy falls back to site.json video_preview_sync.api_url', () => {
  const prev = process.env.VIDEO_SYNC_API_URL;
  delete process.env.VIDEO_SYNC_API_URL;
  const readFileSync = fs.readFileSync;
  const restore = mock.method(fs, 'readFileSync', (filePath, ...args) => {
    if (String(filePath).endsWith(`${path.sep}data${path.sep}site.json`)) {
      return JSON.stringify({
        video_preview_sync: { api_url: 'https://kv-sync.fanyucai3.workers.dev/' },
      });
    }
    return readFileSync(filePath, ...args);
  });
  try {
    const csp = buildCspPolicy({ forMeta: true });
    assert.match(csp, /https:\/\/kv-sync\.fanyucai3\.workers\.dev/);
    assert.match(csp, /https:\/\/\*\.fanyucai3\.workers\.dev/);
  } finally {
    restore.mock.restore();
    if (prev === undefined) delete process.env.VIDEO_SYNC_API_URL;
    else process.env.VIDEO_SYNC_API_URL = prev;
  }
});
