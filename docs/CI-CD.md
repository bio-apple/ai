# CI/CD 与部署

push `main` → [pages.yml](../.github/workflows/pages.yml) 构建并发布 [GitHub Pages](https://bio-apple.github.io/ai/)。

```mermaid
flowchart LR
  A[push main] --> B[video-sync Worker]
  B --> C[astro build]
  C --> D[deploy-pages]
```

并行：[ci.yml](../.github/workflows/ci.yml)（Lint / 单元 / E2E）。

## 工作流

| 工作流                                      | 触发               | 作用                             |
| ------------------------------------------- | ------------------ | -------------------------------- |
| `pages.yml`                                 | push `main` · 手动 | Worker + 构建 + Pages            |
| `ci.yml`                                    | push/PR            | 质量门禁                         |
| `daily-news.yml`                            | 01:00 / 12:00 北京 | 新闻                             |
| `daily-oss.yml` / `daily-courses.yml`       | 02:00              | 开源 / 课程                      |
| `daily-rankings.yml`                        | 03:00              | 排行                             |
| `daily-videos.yml`                          | 04:00 北京         | 近 1 个月，关键词+拒绝表后 Top 3 |
| `site-health.yml` / `weekly-link-check.yml` | 定时               | 探针（顶栏页 + 新鲜度） / lychee |

完整日更说明 → [CONTENT-OPS.md](./CONTENT-OPS.md)

日更工作流用 token commit 后会**显式派发** `pages.yml`；普通 `git push origin main` 会直接触发 Deploy。

## 本地自检

```bash
cp .env.local.example .env.local   # 可选
npm run quality && npm run scan:secrets && npm run test:unit
npm run build && DIST=dist python3 scripts/validate_ci.py
```

## Secrets / Variables

| 名称              | 用途                                                                 |
| ----------------- | -------------------------------------------------------------------- |
| 本站页面浏览      | `CLOUDFLARE_BEACON_TOKEN`，仅 `pages.yml` 注入。没有它时发布仍然成功 |
| 其他分析 ID       | `GA_MEASUREMENT_ID` · `CLARITY_PROJECT_ID` 等，本次不启用            |
| `YOUTUBE_API_KEY` | `daily-videos.yml` YouTube Data API v3                               |
| 视频同步          | 见 [CLOUDFLARE-SYNC.md](./CLOUDFLARE-SYNC.md)                        |

分析与 CSP 细节：[SECURITY.md](./SECURITY.md)

## 本站页面浏览

维护者在 [Cloudflare Web Analytics](https://dash.cloudflare.com/) 查看。站点页面上没有入口，也不展示数字。

1. 在 Web Analytics 添加站点，主机名填 `bio-apple.github.io`，不要写成 `/ai/`。
2. 把 beacon token 放进仓库 Secret `CLOUDFLARE_BEACON_TOKEN`。只有发布构建会把它写入线上的 `analytics-config.json`。没配 Secret 时，发布和 CI 照常成功，只是不记数。
3. 不要把 token 写进仓库或 `.env.local`。它会随线上页面公开下发，只标识这个站点，不是账号 API token。本地预览即使构建结果里带了 token，也不会发送。
4. 看数时把 Exclude Bots 设为 Yes。看数电脑的时区设为上海，控制台时区选 Local。
5. 数字是近似值。近七天按收到的记录计，更早会抽样，大约只能看到最近六个月。查询参数不会出现在路径里。首页路径是 `/ai/`，其余页面带 `.html`。

选择原因见 [adr/0001-cloudflare-web-analytics.md](./adr/0001-cloudflare-web-analytics.md)。
