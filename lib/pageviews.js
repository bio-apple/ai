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

async function showPageviews() {
  const el = document.querySelector('[data-pageviews]');
  if (!el) return;
  const base = document.documentElement?.dataset?.base || '/';
  const prefix = String(base).replace(/\/?$/, '/');
  let api = '';
  try {
    const cfgRes = await fetch(`${prefix}pageviews-config.json`, { cache: 'no-store' });
    if (!cfgRes.ok) return;
    const cfg = await cfgRes.json();
    api = String(cfg.api_url || '').replace(/\/$/, '');
  } catch {
    return;
  }
  if (!api) return;
  const started = Date.now();
  while (Date.now() - started < 20000) {
    let snapshot = null;
    try {
      const res = await fetch(`${api}/pageviews.json`, { cache: 'no-store' });
      if (res.ok) snapshot = await res.json();
    } catch {
      snapshot = null;
    }
    const count = countForPath(location.pathname, snapshot);
    if (count !== null) {
      el.textContent = `本页浏览 ${count}`;
      el.hidden = false;
      return;
    }
    if (snapshot?.ready === true) return;
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }
}

if (typeof document !== 'undefined') showPageviews();
