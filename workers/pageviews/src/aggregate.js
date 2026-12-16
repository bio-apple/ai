/** 把统计后台的按路径计数收成一份公开快照。失败时由调用方保留上一份。 */

const HOST = 'bio-apple.github.io';

export function dateWindows(now = new Date(), spanDays = 180, stepDays = 31) {
  const end = utcDay(now);
  let cursor = addUtcDays(end, -spanDays);
  const windows = [];
  while (cursor.getTime() <= end.getTime()) {
    const windowEnd = addUtcDays(cursor, stepDays - 1);
    const capped = windowEnd.getTime() > end.getTime() ? end : windowEnd;
    windows.push({ start: formatUtc(cursor), end: formatUtc(capped) });
    cursor = addUtcDays(capped, 1);
  }
  return windows;
}

export function addCounts(paths, groups, host = HOST) {
  for (const row of groups || []) {
    const path = row?.dimensions?.requestPath;
    const rowHost = row?.dimensions?.requestHost;
    if (rowHost && rowHost !== host) continue;
    if (typeof path !== 'string' || !path.startsWith('/')) continue;
    const count = Number(row.count);
    if (!Number.isFinite(count) || count < 0) continue;
    paths[path] = (paths[path] || 0) + Math.round(count);
  }
  return paths;
}

export function buildQuery(accountId, siteTag, start, end) {
  return {
    query: `query($account: String!, $site: String!, $start: Date!, $end: Date!) {
      viewer {
        accounts(filter: { accountTag: $account }) {
          rumPageloadEventsAdaptiveGroups(
            filter: { siteTag: $site, date_geq: $start, date_leq: $end, bot: 0 }
            limit: 10000
            orderBy: [count_DESC]
          ) {
            count
            dimensions { requestPath requestHost }
          }
        }
      }
    }`,
    variables: { account: accountId, site: siteTag, start, end },
  };
}

export async function collectPaths(env, fetchImpl = fetch, now = new Date()) {
  const paths = {};
  for (const window of dateWindows(now)) {
    const res = await fetchImpl('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(
        buildQuery(env.CF_ACCOUNT_ID, env.CF_WEB_ANALYTICS_SITE_TAG, window.start, window.end),
      ),
    });
    if (!res.ok) throw new Error(`graphql ${res.status}`);
    const body = await res.json();
    if (body.errors?.length) throw new Error(body.errors[0].message || 'graphql error');
    const groups = body.data?.viewer?.accounts?.[0]?.rumPageloadEventsAdaptiveGroups || [];
    addCounts(paths, groups);
  }
  return paths;
}

function utcDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function addUtcDays(date, days) {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function formatUtc(date) {
  return date.toISOString().slice(0, 10);
}
