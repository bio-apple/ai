import assert from 'node:assert/strict';
import test from 'node:test';
import { countForPath, loadPageviewCount } from '../../lib/pageviews.js';
import { addCounts, collectPaths, dateWindows } from '../../workers/pageviews/src/aggregate.js';
import { ensureSnapshot, readSnapshot, refresh } from '../../workers/pageviews/src/index.js';

test('countForPath uses the browser path and treats a missing path as zero', () => {
  const snapshot = { ready: true, paths: { '/ai/': 12, '/ai/index.html': 3 } };
  assert.equal(countForPath('/ai/', snapshot), 12);
  assert.equal(countForPath('/ai/index.html', snapshot), 3);
  assert.equal(countForPath('/ai/tools/hub.html', snapshot), 0);
  assert.equal(countForPath('/ai/', { ready: false, paths: {} }), null);
  assert.equal(countForPath('/ai/?q=1', snapshot), 0);
});

function clock() {
  let t = 0;
  return {
    now: () => t,
    sleep: async (ms) => {
      t += ms;
    },
  };
}

function jsonResponse(body, ok = true) {
  return {
    ok,
    async json() {
      return body;
    },
  };
}

test('loadPageviewCount waits until the snapshot is ready', async () => {
  const time = clock();
  let snapshots = 0;
  const count = await loadPageviewCount({
    pathname: '/ai/',
    base: '/ai/',
    now: time.now,
    sleep: time.sleep,
    fetchImpl: async (url) => {
      if (String(url).endsWith('pageviews-config.json')) {
        return jsonResponse({ api_url: 'https://example.test/' });
      }
      snapshots += 1;
      if (snapshots === 1) return jsonResponse({ ready: false, paths: {} });
      return jsonResponse({ ready: true, paths: { '/ai/': 10 } });
    },
  });
  assert.equal(count, 10);
  assert.equal(snapshots, 2);
});

test('loadPageviewCount shows zero when the ready snapshot lacks the path', async () => {
  const count = await loadPageviewCount({
    pathname: '/ai/tools/hub.html',
    base: '/ai',
    fetchImpl: async (url) => {
      if (String(url).endsWith('pageviews-config.json')) {
        return jsonResponse({ api_url: 'https://example.test' });
      }
      return jsonResponse({ ready: true, paths: { '/ai/': 10 } });
    },
  });
  assert.equal(count, 0);
});

test('loadPageviewCount stays hidden when config has no address', async () => {
  let snapshots = 0;
  const count = await loadPageviewCount({
    pathname: '/ai/',
    base: '/',
    fetchImpl: async (url) => {
      if (String(url).endsWith('pageviews.json')) snapshots += 1;
      return jsonResponse({ api_url: '' });
    },
  });
  assert.equal(count, null);
  assert.equal(snapshots, 0);
});

test('addCounts keeps this host and sums page views', () => {
  const paths = {};
  addCounts(paths, [
    { count: 2.2, dimensions: { requestPath: '/ai/', requestHost: 'bio-apple.github.io' } },
    { count: 4, dimensions: { requestPath: '/ai/', requestHost: 'bio-apple.github.io' } },
    { count: 9, dimensions: { requestPath: '/secret', requestHost: 'other.example' } },
  ]);
  assert.deepEqual(paths, { '/ai/': 6 });
});

test('dateWindows cover about six months without gaps', () => {
  const windows = dateWindows(new Date('2026-06-15T15:00:00Z'));
  assert.equal(windows[0].start, '2025-12-17');
  assert.equal(windows.at(-1).end, '2026-06-15');
  for (let i = 1; i < windows.length; i += 1) {
    const prev = new Date(`${windows[i - 1].end}T00:00:00Z`);
    prev.setUTCDate(prev.getUTCDate() + 1);
    assert.equal(windows[i].start, prev.toISOString().slice(0, 10));
  }
});

test('refresh writes one snapshot and keeps the previous one when a window fails', async () => {
  const puts = [];
  const env = {
    CF_ANALYTICS_TOKEN: 'token',
    CF_ACCOUNT_ID: 'account',
    CF_WEB_ANALYTICS_SITE_TAG: 'site',
    PAGEVIEWS_KV: {
      async put(key, value) {
        puts.push({ key, value });
      },
    },
  };
  const ok = async () => ({
    ok: true,
    async json() {
      return {
        data: {
          viewer: {
            accounts: [
              {
                rumPageloadEventsAdaptiveGroups: [
                  {
                    count: 1,
                    dimensions: { requestPath: '/ai/', requestHost: 'bio-apple.github.io' },
                  },
                ],
              },
            ],
          },
        },
      };
    },
  });
  await refresh(env, ok, new Date('2026-06-15T00:00:00Z'));
  assert.equal(puts.length, 1);
  const saved = JSON.parse(puts[0].value);
  assert.equal(saved.ready, true);
  assert.equal(saved.paths['/ai/'], dateWindows(new Date('2026-06-15T00:00:00Z')).length);

  let calls = 0;
  await assert.rejects(
    refresh(
      env,
      async () => {
        calls += 1;
        if (calls === 2)
          return {
            ok: false,
            async json() {
              return {};
            },
          };
        return ok();
      },
      new Date('2026-06-15T00:00:00Z'),
    ),
  );
  assert.equal(puts.length, 1);
});

function memoryKv(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async put(key, value) {
      store.set(key, value);
    },
  };
}

test('ensureSnapshot records a failure without replacing a ready snapshot', async () => {
  const kv = memoryKv();
  const env = {
    CF_ANALYTICS_TOKEN: 'token',
    CF_ACCOUNT_ID: 'account',
    CF_WEB_ANALYTICS_SITE_TAG: 'site',
    PAGEVIEWS_KV: kv,
  };
  const denied = async () => ({
    ok: true,
    async json() {
      return { errors: [{ message: 'denied' }] };
    },
  });
  await ensureSnapshot(env, denied, new Date('2026-06-15T00:00:00Z'));
  assert.deepEqual(await readSnapshot(env), { ready: false, paths: {}, error: 'denied' });

  kv.store.delete('refresh-lock');
  await kv.put(
    'snapshot',
    JSON.stringify({ ready: true, paths: { '/ai/': 4 } }),
  );
  await ensureSnapshot(env, denied, new Date('2026-06-15T00:00:00Z'));
  assert.deepEqual(await readSnapshot(env), { ready: true, paths: { '/ai/': 4 } });
});

test('collectPaths rejects a graphql error without returning paths', async () => {
  await assert.rejects(
    collectPaths(
      {
        CF_ANALYTICS_TOKEN: 'token',
        CF_ACCOUNT_ID: 'account',
        CF_WEB_ANALYTICS_SITE_TAG: 'site',
      },
      async () => ({
        ok: true,
        async json() {
          return { errors: [{ message: 'denied' }] };
        },
      }),
      new Date('2026-06-15T00:00:00Z'),
    ),
    /denied/,
  );
});
