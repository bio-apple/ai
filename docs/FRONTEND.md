# 前端能力

搜索、推荐、漏斗、视频页等运行时行为。架构见 [ARCHITECTURE.md](./ARCHITECTURE.md)。

## 1. 全站搜索

- 顶栏唯一入口（`⌘K` / `Ctrl+K`）；`search-index.json` + Fuse.js（`lib/search.js`）
- 工具名可直达 `tools/*.html`；历史存 `localStorage`
- 下拉可「用站内索引搜索」，打开同一套检索面板（标题「在本站搜索」，无右侧悬浮按钮）

## 2. 按任务匹配

- `site.ai_picker` → 构建期 `recommend-rules.json`；运行时是关键词打分，不是 LLM
- 场景芯片 + 最多 3 个工具 + 一个下一步（`HomeRecommend.astro` / `recommend.js`）
- 场景点击、未匹配、空提交写入 `localStorage` 键 `bioai.flywheel`（最近 100 条），同时打点；不接模型

## 3. 首页结构

| 区块     | id / 组件                        | 说明                                     |
| -------- | -------------------------------- | ---------------------------------------- |
| 匹配     | Hero 内 `HomeRecommend`          | 先说要做什么                             |
| AI 简报  | `#home-daily`                    | 资讯 / 开源升温 / 编辑视频各 1 条        |
| 知识版图 | `#home-ai-map` `HomeAiMap.astro` | 绿色圈层可点并讲解；黄色基础学科只作图示 |
| 下一步   | `#home-community`                | 工具中心三榜、开源精选                   |

独立页（开源 / 课程 / 新闻 / 视频）用 `StandaloneLayout`。左侧「本页目录」只扫可见的 `h2–h4`（跳过 `.visually-hidden`）。没有标题时不给 `body` 加 `toc-enabled`，侧栏不显示，避免空栏盖住正文左缘。日更视频卡片标题不用 `h4`，以免目录被每条标题撑满。

无障碍：跳过链接 `#main-content`；知识版图绿色圈层是真正的 `<a>`，黄色基础学科为普通图形文字；动效尊重 `prefers-reduced-motion`。

## 4. 新闻热点页

- 主列表 `#daily-news-list`：`news.js` 按分类（新模型发布 / 新工具上线 / 开源项目 / 行业新闻 / 中文资讯）分组
- 量子位官网「热门文章」（近 30 天）并入上述分类，不单独成块；条目带 `window_hours: 720`，默认「近 7×24h」仍可见
- SSR 先输出最多 48 条，`news.js` hydrate 后按分类重绘
- 组件：`SsrNewsList.astro`；来源芯片 `NewsSourceChip.astro`
- 首页简报的「资讯」优先新模型发布；「行业新闻」不含「中文资讯」分类

## 5. 内容漏斗

- `funnel.js`：统一 `journey_id` / `funnel_step`，对接 Umami / GA4

## 6. 虚拟列表

- `lib/virtual-list.js`：工具榜、GitHub 热门等长列表可视区渲染

## 7. 开源精选

- 数据：开源页读 `oss-projects.json`（每方向最多 10 条）。`site.oss_frameworks` 只同步前 3 条
- 页：`oss.html`。全部方向每向画前 3 条；点方向名只看该方向名单。Hero「今日升温」取前 3 条里 `heat_score` 最高项
- 第 4 到第 10 名不进站内搜索。本周上升最快在整份方向名单里算，不在前 3 条时全部方向上不显示这枚标记
- 卡片右上角一枚热度条（`ossHeatLabel`，如 `日榜 #6 · 热度 205`）；升温直接用 `heat_score`，不再塞进访问量字段
- `audienceTags` 不含与顶栏 chip 重复的方向名（Agent / Coding Agent 等）
- 「本周上升最快」是方向内升幅，与 Trending 名次不是同一信号

## 8. 链接兜底

- `lib/link-guard.js`：外链 `noreferrer`、图片失败占位、GitHub 404 探测
- CSP 须含 `https://api.github.com`

## 9. SEO

- TDK / OG / Twitter：`SeoHead.astro` + `data/site.json` → `meta`
- JSON-LD：`src/lib/schema.ts`（WebSite / Organization / 工具 / 课程 / 新闻 / 开源 / 视频 ItemList + BreadcrumbList）
- 校验：`DIST=dist python3 scripts/validate_ci.py opengraph jsonld`

## 10. PWA 离线

- `manifest.webmanifest` + `sw.js`（同域，scope `/ai/`）
- 预缓存首页 / 开源 / 课程 / 工具中心 / 新闻 / 视频 / `search-index.json` / `knowledge.js`
- 知识 JSON 走 stale-while-revalidate；`analytics-config.json` 每次走网络，不写入缓存。无网导航回退已缓存首页
- CSP：`worker-src 'self'`；`sw.js` 不长缓存（`max-age=0`）
- 线上核对用强制刷新（Mac `Cmd+Shift+R`）或 `?v=` 缓存破坏

## 11. AI 视频

| 类型         | 入口                 | 数据                                                            |
| ------------ | -------------------- | --------------------------------------------------------------- |
| 首页编辑片单 | `#home-video-picks`  | `data/home-video-picks.json`，不按播放量                        |
| 专区完整列表 | `videos.html` 日更区 | 近 30 天、`lib/video-quality.js`（关键词+拒绝表）后每平台 Top 3 |
| 用户粘贴     | `videos.html` 收藏   | `localStorage` + Cloudflare KV                                  |

展示：`src/components/SsrVideosList.astro` + `css/videos.css`。JSON 可含 `summary`，日更卡片不渲染摘要。  
用户页：`videos.js` · `lib/video-preview*.js` · Worker `/meta` 封面。手删收藏同样写入 `bioai.flywheel`。跨设备见 [CLOUDFLARE-SYNC.md](./CLOUDFLARE-SYNC.md)。  
共享 sync 码默认 `bioai-videos`。

## 12. 页面脚本

独立页按需加载：`oss.js` / `courses.js` / `news.js` / `videos.js`。  
首页检索面板 `knowledge.js` 在 idle 后加载（站内 Fuse/BM25，不是对话助手）。

## 相关

[SETUP.md](./SETUP.md) · [CONTENT-OPS.md](./CONTENT-OPS.md) · [SECURITY.md](./SECURITY.md)
