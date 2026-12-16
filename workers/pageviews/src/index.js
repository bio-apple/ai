/**
 * 每 10 分钟从统计后台写出按路径的本页浏览。
 * 同步失败时不覆盖 KV 里上一份成功的快照。
 */
import { collectPaths } from './aggregate.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

const KV_KEY = 'snapshot';
const LOCK_KEY = 'refresh-lock';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

export async function refresh(env, fetchImpl = fetch, now = new Date()) {
  if (!env.CF_ANALYTICS_TOKEN || !env.CF_ACCOUNT_ID || !env.CF_WEB_ANALYTICS_SITE_TAG) {
    return { updated: false };
  }
  const paths = await collectPaths(env, fetchImpl, now);
  await env.PAGEVIEWS_KV.put(KV_KEY, JSON.stringify({ ready: true, paths }));
  return { updated: true };
}

export async function readSnapshot(env) {
  const raw = await env.PAGEVIEWS_KV.get(KV_KEY);
  if (!raw) return { ready: false, paths: {} };
  try {
    const data = JSON.parse(raw);
    if (data?.ready === true && data.paths) return data;
    const error = typeof data?.error === 'string' ? data.error.slice(0, 180) : '';
    return error ? { ready: false, paths: {}, error } : { ready: false, paths: {} };
  } catch {
    return { ready: false, paths: {} };
  }
}

async function rememberFailure(env, message) {
  const current = await readSnapshot(env);
  if (current.ready === true) return;
  const error = String(message || 'refresh failed')
    .replace(/\s+/g, ' ')
    .slice(0, 180);
  await env.PAGEVIEWS_KV.put(KV_KEY, JSON.stringify({ ready: false, paths: {}, error }));
}

/** 没有成功快照时补写一次。失败只记下原因，不覆盖上一份成功快照。 */
export async function ensureSnapshot(env, fetchImpl = fetch, now = new Date()) {
  if (await env.PAGEVIEWS_KV.get(LOCK_KEY)) return;
  await env.PAGEVIEWS_KV.put(LOCK_KEY, '1', { expirationTtl: 60 });
  try {
    const result = await refresh(env, fetchImpl, now);
    if (!result.updated) await rememberFailure(env, 'missing analytics config');
  } catch (err) {
    console.error('pageviews refresh failed', err);
    await rememberFailure(env, err?.message || 'refresh failed');
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'GET') return json({ ready: false, paths: {} }, 405);
    const path = new URL(request.url).pathname;
    if (path !== '/' && path !== '/pageviews.json') return json({ ready: false, paths: {} }, 404);
    const snapshot = await readSnapshot(env);
    if (snapshot.ready !== true) ctx?.waitUntil(ensureSnapshot(env));
    return json(snapshot);
  },

  async scheduled(_event, env, ctx) {
    const job = ensureSnapshot(env);
    ctx.waitUntil(job);
    await job;
  },
};
