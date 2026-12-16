#!/usr/bin/env bash
# CI：创建本页浏览 KV（若不存在）并部署 pageviews Worker
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=deploy-worker-common.sh
source "$ROOT/scripts/deploy-worker-common.sh"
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

SITE_TAG="${CLOUDFLARE_WEB_ANALYTICS_SITE_TAG:-}"
if [ -n "$SITE_TAG" ] && ! printf '%s' "$SITE_TAG" | grep -Eq '^[A-Za-z0-9_-]+$'; then
  echo "CLOUDFLARE_WEB_ANALYTICS_SITE_TAG 含有无法写入配置的字符" >&2
  exit 1
fi

KV_ID="$(resolve_kv_id PAGEVIEWS_KV PAGEVIEWS_KV bioai-pageviews-PAGEVIEWS_KV "本页浏览 KV namespace id")"
echo "使用本页浏览 KV id: $KV_ID"
write_deploy_toml "$KV_ID"

cat >> wrangler.deploy.toml <<EOF

[vars]
CF_ACCOUNT_ID = "${CLOUDFLARE_ACCOUNT_ID}"
CF_WEB_ANALYTICS_SITE_TAG = "${SITE_TAG}"
EOF

run_wrangler_deploy

if [ -n "${CLOUDFLARE_ANALYTICS_API_TOKEN:-}" ]; then
  printf '%s' "$CLOUDFLARE_ANALYTICS_API_TOKEN" | npx wrangler secret put CF_ANALYTICS_TOKEN --config wrangler.deploy.toml
else
  echo "CLOUDFLARE_ANALYTICS_API_TOKEN 未设置，Worker 已部署但还不会同步本页浏览" >&2
fi

API_URL="$(read_worker_url bioai-pageviews)"
rm -f wrangler.deploy.toml "$DEPLOY_LOG"

echo "PAGEVIEWS_API_URL=$API_URL"
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  echo "api_url=$API_URL" >> "$GITHUB_OUTPUT"
fi
