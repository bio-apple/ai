#!/usr/bin/env bash
# CI：创建本页浏览 KV（若不存在）并部署 pageviews Worker
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/workers/pageviews"

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then
  echo "CLOUDFLARE_API_TOKEN 未设置，跳过本页浏览 Worker 部署" >&2
  exit 0
fi

if [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  echo "CLOUDFLARE_ACCOUNT_ID 未设置，无法部署本页浏览 Worker。" >&2
  exit 1
fi

if ! printf '%s' "$CLOUDFLARE_ACCOUNT_ID" | grep -Eq '^[A-Za-z0-9_-]+$'; then
  echo "CLOUDFLARE_ACCOUNT_ID 含有无法写入配置的字符" >&2
  exit 1
fi

KV_ID="${CLOUDFLARE_KV_NAMESPACE_ID:-}"
if [ -z "$KV_ID" ]; then
  KV_ID="$(npx wrangler kv namespace list 2>/dev/null | node -e "
    let d='';
    process.stdin.on('data', (c) => (d += c));
    process.stdin.on('end', () => {
      try {
        const rows = JSON.parse(d || '[]');
        const hit = rows.find((r) => r.title === 'PAGEVIEWS_KV' || r.title === 'bioai-pageviews-PAGEVIEWS_KV');
        process.stdout.write(hit?.id || '');
      } catch {
        process.stdout.write('');
      }
    });
  ")"
fi

if [ -z "$KV_ID" ]; then
  echo "创建 KV namespace PAGEVIEWS_KV…"
  KV_ID="$(npx wrangler kv namespace create PAGEVIEWS_KV 2>&1 | grep -oE '[a-f0-9]{32}' | head -1)"
fi

if [ -z "$KV_ID" ]; then
  echo "无法获取本页浏览 KV namespace id" >&2
  exit 1
fi

SITE_TAG="${CLOUDFLARE_WEB_ANALYTICS_SITE_TAG:-}"
if [ -n "$SITE_TAG" ] && ! printf '%s' "$SITE_TAG" | grep -Eq '^[A-Za-z0-9_-]+$'; then
  echo "CLOUDFLARE_WEB_ANALYTICS_SITE_TAG 含有无法写入配置的字符" >&2
  exit 1
fi

echo "使用本页浏览 KV id: $KV_ID"
cp wrangler.toml wrangler.deploy.toml
if [[ "$OSTYPE" == "darwin"* ]]; then
  sed -i '' "s/REPLACE_WITH_KV_NAMESPACE_ID/${KV_ID}/" wrangler.deploy.toml
else
  sed -i "s/REPLACE_WITH_KV_NAMESPACE_ID/${KV_ID}/" wrangler.deploy.toml
fi

cat >> wrangler.deploy.toml <<EOF

[vars]
CF_ACCOUNT_ID = "${CLOUDFLARE_ACCOUNT_ID}"
CF_WEB_ANALYTICS_SITE_TAG = "${SITE_TAG}"
EOF

DEPLOY_LOG="$(mktemp)"
npx wrangler deploy --config wrangler.deploy.toml 2>&1 | tee "$DEPLOY_LOG"

if [ -n "${CLOUDFLARE_ANALYTICS_API_TOKEN:-}" ]; then
  printf '%s' "$CLOUDFLARE_ANALYTICS_API_TOKEN" | npx wrangler secret put CF_ANALYTICS_TOKEN --config wrangler.deploy.toml
else
  echo "CLOUDFLARE_ANALYTICS_API_TOKEN 未设置，Worker 已部署但还不会同步本页浏览" >&2
fi

rm -f wrangler.deploy.toml

API_URL="$(grep -oE 'https://[a-zA-Z0-9._-]+\.workers\.dev' "$DEPLOY_LOG" | head -1)"
if [ -z "$API_URL" ]; then
  API_URL="https://bioai-pageviews.${CLOUDFLARE_ACCOUNT_SUBDOMAIN:-unknown}.workers.dev"
fi

echo "PAGEVIEWS_API_URL=$API_URL"
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  echo "api_url=$API_URL" >> "$GITHUB_OUTPUT"
fi
