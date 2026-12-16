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

async function readSnapshot(env) {
  const raw = await env.PAGEVIEWS_KV.get(KV_KEY);
  if (!raw) return { ready: false, paths: {} };
  try {
    const data = JSON.parse(raw);
    if (!data || data.ready !== true || !data.paths) return { ready: false, paths: {} };
    return data;
  } catch {
    return { ready: false, paths: {} };
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'GET') return json({ ready: false, paths: {} }, 405);
    const path = new URL(request.url).pathname;
    if (path !== '/' && path !== '/pageviews.json') return json({ ready: false, paths: {} }, 404);
    return json(await readSnapshot(env));
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      refresh(env).catch((err) => {
        console.error('pageviews refresh failed', err);
      }),
    );
  },
};
