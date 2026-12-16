#!/usr/bin/env bash
# 两个 Worker 共用的 KV 解析、配置替换和地址提取。由部署脚本 source，不要直接执行。

resolve_kv_id() {
  local binding="$1"
  local title_a="$2"
  local title_b="$3"
  local fail_label="${4:-KV namespace id}"
  local kv_id="${CLOUDFLARE_KV_NAMESPACE_ID:-}"
  if [ -n "$kv_id" ]; then
    printf '%s' "$kv_id"
    return
  fi
  kv_id="$(npx wrangler kv namespace list 2>/dev/null | node -e "
    let d='';
    process.stdin.on('data', (c) => (d += c));
    process.stdin.on('end', () => {
      try {
        const rows = JSON.parse(d || '[]');
        const hit = rows.find((r) => r.title === process.argv[1] || r.title === process.argv[2]);
        process.stdout.write(hit?.id || '');
      } catch {
        process.stdout.write('');
      }
    });
  " "$title_a" "$title_b")"
  if [ -z "$kv_id" ]; then
    echo "创建 KV namespace ${binding}…" >&2
    kv_id="$(npx wrangler kv namespace create "$binding" 2>&1 | grep -oE '[a-f0-9]{32}' | head -1)"
  fi
  if [ -z "$kv_id" ]; then
    echo "无法获取 ${fail_label}" >&2
    return 1
  fi
  printf '%s' "$kv_id"
}

write_deploy_toml() {
  local kv_id="$1"
  cp wrangler.toml wrangler.deploy.toml
  if [[ "$OSTYPE" == "darwin"* ]]; then
    sed -i '' "s/REPLACE_WITH_KV_NAMESPACE_ID/${kv_id}/" wrangler.deploy.toml
  else
    sed -i "s/REPLACE_WITH_KV_NAMESPACE_ID/${kv_id}/" wrangler.deploy.toml
  fi
}

run_wrangler_deploy() {
  DEPLOY_LOG="$(mktemp)"
  npx wrangler deploy --config wrangler.deploy.toml 2>&1 | tee "$DEPLOY_LOG"
}

read_worker_url() {
  local name="$1"
  local url
  url="$(grep -oE 'https://[a-zA-Z0-9._-]+\.workers\.dev' "$DEPLOY_LOG" | head -1)"
  if [ -z "$url" ]; then
    url="https://${name}.${CLOUDFLARE_ACCOUNT_SUBDOMAIN:-unknown}.workers.dev"
  fi
  printf '%s' "$url"
}
