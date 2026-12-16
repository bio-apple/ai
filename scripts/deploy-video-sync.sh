#!/usr/bin/env bash
# CI：创建 KV（若不存在）并部署 video-sync Worker，输出 Workers URL
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=deploy-worker-common.sh
source "$ROOT/scripts/deploy-worker-common.sh"
cd "$ROOT/workers/video-sync"

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then
  echo "CLOUDFLARE_API_TOKEN / CLOUDFLARE_API_KEY 未设置，跳过 Worker 部署" >&2
  exit 0
fi

if [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  echo "CLOUDFLARE_ACCOUNT_ID 未设置，无法部署 Worker。请在 GitHub Secrets 添加 Account ID。" >&2
  exit 1
fi

KV_ID="$(resolve_kv_id SYNC_KV SYNC_KV bioai-video-sync-SYNC_KV)"
echo "使用 KV id: $KV_ID"
write_deploy_toml "$KV_ID"

run_wrangler_deploy
API_URL="$(read_worker_url bioai-video-sync)"
rm -f wrangler.deploy.toml "$DEPLOY_LOG"

echo "VIDEO_SYNC_API_URL=$API_URL"
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  echo "api_url=$API_URL" >> "$GITHUB_OUTPUT"
fi
