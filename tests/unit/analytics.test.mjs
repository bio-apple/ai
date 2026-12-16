import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = fs.readFileSync(path.join(ROOT, 'analytics.js'), 'utf8');

function loadAnalytics(hostname) {
  const scripts = [];
  const listeners = {};
  const document = {
    documentElement: { dataset: { base: '/' } },
    addEventListener(type, fn) {
      listeners[type] = fn;
    },
    createElement() {
      return {
        dataset: {},
        setAttribute(name, value) {
          this[name] = value;
        },
      };
    },
    head: {
      appendChild(el) {
        scripts.push(el);
      },
    },
  };
  const calls = [];
  const context = {
    location: { hostname, pathname: '/ai/' },
    document,
    fetch: async (url, opts) => {
      calls.push({ url, opts });
      return {
        ok: true,
        json: async () => ({
          cloudflare_beacon_token: 'site-token',
          track_engagement: false,
        }),
      };
    },
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(SOURCE, context);
  return { scripts, ready: listeners.DOMContentLoaded, calls };
}

test('Cloudflare beacon loads only on the production host', async () => {
  const local = loadAnalytics('127.0.0.1');
  await local.ready();
  assert.equal(local.scripts.length, 0);

  const production = loadAnalytics('bio-apple.github.io');
  await production.ready();
  assert.equal(production.calls[0].opts.cache, 'no-store');
  assert.match(String(production.calls[0].url), /analytics-config\.json$/);
  assert.equal(production.scripts.length, 1);
  assert.equal(production.scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
  assert.match(production.scripts[0]['data-cf-beacon'], /site-token/);
});

test('service worker does not cache analytics config', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /analytics-config\.json[\s\S]*?respondWith\(fetch\(request\)\)/);
});
