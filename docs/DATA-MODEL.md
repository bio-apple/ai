# 核心数据模型

Schema：`schemas/*.json`  
校验：`DIST=dist python3 scripts/validate_ci.py`  
展示派生：`lib/content-display.js`（相对时间、来源标记、开源人群标签；三榜 `pick_reason` 只走人工对照表，未命中则空）

日更脚本把**展示字段和标题分开写**：标题不粘连源站名（`量子位` / `| OpenAI`），源站放 `source`。

## 1. 文件总览

| 文件                                         | 位置    | 维护          | Schema / CI                  |
| -------------------------------------------- | ------- | ------------- | ---------------------------- |
| `site.json`                                  | `data/` | 手工          | 文档约定 · `data`            |
| `tools.json` / `rankings.json`               | `data/` | 手工 / 日更   | `data`                       |
| `tool-relations.json`                        | `data/` | 手工          | `tool-relations.schema.json` |
| `local-deploy.json`                          | `data/` | 手工          | `local-deploy.schema.json`   |
| `oss-projects.json`                          | `data/` | 日更          | 同步到 `site.oss_frameworks` |
| `ai-news.json`                               | 根      | 日更          | `ai-news.schema.json`        |
| `ai-courses.json`                            | 根      | 日更          | `ai-courses.schema.json`     |
| `daily-videos.json`                          | 根      | 每日定时      | `daily-videos.schema.json`   |
| `home-video-picks.json`                      | `data/` | 手工          | 首页编辑片单                 |
| `daily-videos.latest.json`                   | dist    | prebuild 瘦身 | —                            |
| `search-index.json` / `recommend-rules.json` | dist    | prebuild      | 对应 schema                  |
| `analytics.json`                             | `data/` | 手工          | 分析开关 · CI `analytics`    |

交叉引用（CI 强制）：`tool-relations` ⊆ `tools`；`ai_picker.tools` 可解析。

## 2. `site.json` 要点

全站中枢，Astro `src/lib/data.ts` 构建期 import。

| 字段                                 | 说明                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------- |
| `meta`                               | TDK / OG / `base_url`                                                     |
| `nav` / `hero` / `footer`            | 导航与首页                                                                |
| `home_tool_categories` / `ai_picker` | 工具卡与推荐场景                                                          |
| `guides` / `learning_paths`          | 进阶指南页（`guides/advanced.html`）                                      |
| `oss_frameworks`                     | 开源升温（`fetch_oss_heating.py` 写入，字段与 `oss-projects.items` 对齐） |
| `news_page`                          | 新闻热点页标题与导语                                                      |
| `video_preview_sync`                 | `{ api_url, shared_key }` → `#video-sync-config`                          |

细节以仓库内 JSON 为准；改导航/文案见 [DEVELOPER.md](../DEVELOPER.md)。

## 3. 运行时抓取 JSON

### 3.1 `ai-news.json` · NewsItem

根：`updated_at`, `date`, `window_hours`, `items[]`, `qbitai_hot?`, `watch_sources[]`

| 字段           | 必填 | 说明                                                     |
| -------------- | ---- | -------------------------------------------------------- |
| `title`        | 是   | 纯标题；写入前 `clean_news_items` 去掉尾部源站           |
| `url`          | 是   | 原文链接                                                 |
| `source`       | 推荐 | 独立源站名（量子位 / OpenAI / GitHub Trending）          |
| `published_at` | 推荐 | ISO8601 +08:00，前端显示相对时间                         |
| `category`     | 否   | 新模型发布 / 新工具上线 / 开源项目 / 行业新闻 / 中文资讯 |
| `summary`      | 否   | ≤160 字                                                  |
| `id`           | 否   | `sha1(url)[:12]`                                         |
| `window_hours` | 否   | 量子位热门为 `720`；缺省则用根上的 168h 窗口             |

`items`：滚动 7×24 小时多样新闻，并入量子位官网首页「热门文章」（`config/news-fetch.yaml` 的 `qbitai_hot`，滚动 30 天）。热门条目按 `category_keywords` 分到新模型发布 / 新工具上线 / 开源项目 / 行业新闻 / 中文资讯等既有分类，并带 `window_hours: 720`，避免被 168h 窗口滤掉。`qbitai_hot` 仍作为抓取副本保留。热门 URL 可与 RSS 重复；CI 去重只检查主 `items`。

展示层再跑 `displayNewsTitle`。来源用 `news-source-chip`，不把源站拼进标题。

### 3.2 `oss-projects.json` · OssItem

根：`updated_at`, `window`, `items[]`  
`site.oss_frameworks` 是同一套字段的精简同步。开源页优先读 `oss-projects.json`。

| 字段                                           | 说明                                                         |
| ---------------------------------------------- | ------------------------------------------------------------ |
| `repo` / `name` / `stars` / `category`         | 基础                                                         |
| `summary`                                      | GitHub description，卡片「一句话」                           |
| `heat_score`                                   | 排序用；展示写成「日榜 #N · 热度 205」                       |
| `sources`                                      | `trending:daily` / `trending:weekly` / `search` / `priority` |
| `rank`                                         | 方向内 1–3                                                   |
| `trending_daily_rank` / `trending_weekly_rank` | 可空                                                         |
| `pushed_at` / `created_at`                     | ISO 时间                                                     |
| `stars_weekly`                                 | 按仓库年龄估算的周均 Star                                    |
| `stars_delta`                                  | 相对上次快照的 Star 差                                       |
| `is_new` / `is_fastest`                        | 上周新增 / 方向内上升最快                                    |

构建期派生 `audienceTags`（如 `写代码` / `社区主流`），不写回 JSON。热度展示只走 `ossHeatLabel` 一枚条。

### 3.3 `rankings.json` · 三榜

根：`month`, `month_label`, `updated_at`（`YYYY-MM-DD`）, `boards[]`, `highlights[]`

`boards[].items[]`：

| 字段                    | 说明                                                     |
| ----------------------- | -------------------------------------------------------- |
| `rank` / `name` / `url` | 基础                                                     |
| `visits`                | 仅 AICPB 访问量                                          |
| `metric_value`          | 该榜主指标（AICPB 访问量 / LMSYS Elo / AA Index）        |
| `mom`                   | 次指标（月环比 / votes / 厂商）                          |
| `description`           | 厂商或备注，可空                                         |
| `mom_bar_pct`           | AICPB 柱宽                                               |
| `pick_reason`           | 可选；仅展示人工写好的对照表。未写则留空，不按榜单编套话 |

页头写出 `updated_at`；超过 2 天显示「数据停在 YYYY-MM-DD（未日更）」（`rankingUpdatedLabel`）。  
日更脚本：AICPB / Arena（HF `lmarena-ai/leaderboard-dataset`）/ Artificial Analysis；单榜失败时保留该榜缓存并继续写入其余榜。

### 3.4 其他

| 文件                    | 关键字段                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------- |
| `ai-courses.json`       | `updated_at`, 按 track 分组的课程                                                       |
| `daily-videos.json`     | `updated_at`, `batches[]`；CDN 用 slim `latest`                                         |
| `home-video-picks.json` | `updated_at`, `items[]`（`id` / `platform` / `title` / `url` / `author` / `thumbnail`） |

`daily-videos.json`：近 1 个月、`min_views ≥ 10000`、关键词 + 拒绝表（`涉黄` / `绕过审核` / `锟斤拷`）、每平台 Top 3（`config/video-fetch.yaml`）。  
展示：`prepareVideos()` + `lib/video-quality.js` 再滤一遍。首页片单见 `data/home-video-picks.json`（手工 URL 列表，不按播放量）。

## 4. 校验

```bash
npm run build
DIST=dist python3 scripts/validate_ci.py
# 单项：data | news | courses | videos | secrets | opengraph | jsonld
```

## 相关

[ARCHITECTURE.md](./ARCHITECTURE.md) · [CONTENT-OPS.md](./CONTENT-OPS.md) · `schemas/`
