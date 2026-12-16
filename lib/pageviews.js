/** 页脚上的本页浏览：只读公开快照，按地址栏路径取这一页。 */

export function countForPath(pathname, snapshot) {
  if (
    !snapshot ||
    snapshot.ready !== true ||
    !snapshot.paths ||
    typeof snapshot.paths !== 'object'
  ) {
    return null;
  }
  if (typeof pathname !== 'string' || !pathname.startsWith('/')) return null;
  if (Object.prototype.hasOwnProperty.call(snapshot.paths, pathname)) {
    const n = snapshot.paths[pathname];
    if (!Number.isInteger(n) || n < 0) return null;
    return n;
  }
  return 0;
}

/**
 * 读公开配置和快照，返回这一页的次数。
 * 还没有成功快照时返回 null（页脚保持隐藏）。
 */
export async function loadPageviewCount({
  pathname,
  base = '/',
  fetchImpl = fetch,
  now = () => Date.now(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  waitMs = 20000,
  intervalMs = 2500,
} = {}) {
  const prefix = String(base).replace(/\/?$/, '/');
  let api = '';
  try {
    const cfgRes = await fetchImpl(`${prefix}pageviews-config.json`, { cache: 'no-store' });
    if (!cfgRes.ok) return null;
    const cfg = await cfgRes.json();
    api = String(cfg.api_url || '').replace(/\/$/, '');
  } catch {
    return null;
  }
  if (!api) return null;
  const started = now();
  while (now() - started < waitMs) {
    let snapshot = null;
    try {
      const res = await fetchImpl(`${api}/pageviews.json`, { cache: 'no-store' });
      if (res.ok) snapshot = await res.json();
    } catch {
      snapshot = null;
    }
    const count = countForPath(pathname, snapshot);
    if (count !== null) return count;
    if (snapshot?.ready === true) return null;
    await sleep(intervalMs);
  }
  return null;
}

async function showPageviews() {
  const el = document.querySelector('[data-pageviews]');
  if (!el) return;
  const count = await loadPageviewCount({
    pathname: location.pathname,
    base: document.documentElement?.dataset?.base || '/',
  });
  if (count === null) return;
  el.textContent = `本页浏览 ${count}`;
  el.hidden = false;
}

if (typeof document !== 'undefined') showPageviews();
