/**
 * 新闻标题剥离尾部源站名 + 去重（与 scripts/news_dedupe.py 行为对齐）。
 * ESM：Node 单测、Astro runtime、浏览器 module 适配器共用。
 */

export const KNOWN_TRAILING_SOURCES = [
  'OpenAI',
  'Anthropic',
  '量子位',
  '机器之心',
  '新智元',
  '智源社区',
  '智源',
  'Google DeepMind',
  'DeepMind',
  'Google AI',
  'NVIDIA AI',
  'NVIDIA Blog',
  'Hugging Face',
  'HuggingFace',
  'TechCrunch',
  'The Verge',
  'VentureBeat',
  'arXiv cs.AI',
  'arXiv',
  'GitHub Trending',
  'GitHub',
];

/** @type {string} */
const TRAILING_SEP = String.raw`[\s|/·•・\-–—\uFF5C\uFF0F\uFF1A:：]+`;

function trimTrailingSourcePunct(s) {
  return s.replace(/[\s\t|\-·•–—｜：:/]+$/u, '');
}

/**
 * @param {string} source
 * @returns {string[]}
 */
export function sourceAliases(source) {
  const raw = String(source || '')
    .normalize('NFKC')
    .trim();
  if (!raw) return [];
  /** @type {Set<string>} */
  const aliases = new Set([raw]);
  const parts = raw.split(/\s+/);
  if (parts.length > 1) {
    aliases.add(parts[0]);
    aliases.add(parts[parts.length - 1]);
  }
  for (const suffix of [' Blog', ' News', ' 社区']) {
    if (raw.endsWith(suffix) && raw.length > suffix.length + 1) {
      aliases.add(raw.slice(0, -suffix.length).trim());
    }
  }
  return [...aliases].sort((a, b) => b.length - a.length);
}

/** @param {string} title */
export function normalizeNewsTitle(title) {
  const text = String(title || '')
    .normalize('NFKC')
    .replace(/\u3000/g, ' ');
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * 去掉标题尾部粘连的源站名（「… | OpenAI」「…量子位」），留给独立 badge。
 * @param {string} title
 * @param {string} [source]
 */
export function stripTrailingSource(title, source = '') {
  // 不整串 NFKC，避免全角标点被改成半角
  let text = String(title || '')
    .replace(/\u3000/g, ' ')
    .trim();
  if (!text) return text;

  const seen = new Set();
  /** @type {string[]} */
  const candidates = [];
  for (const alias of [...sourceAliases(source), ...KNOWN_TRAILING_SOURCES]) {
    const key = alias.toLowerCase();
    if (!alias || seen.has(key)) continue;
    seen.add(key);
    candidates.push(alias);
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const alias of candidates) {
      const esc = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      const sepRe = new RegExp(`(?:${TRAILING_SEP})${esc}\\s*$`, 'iu');
      let m = sepRe.exec(text);
      if (m) {
        text = trimTrailingSourcePunct(text.slice(0, m.index)).trim();
        changed = true;
        break;
      }

      if (/[\u4e00-\u9fff]/u.test(alias)) {
        const cjkRe = new RegExp(`(?<=[\\u4e00-\\u9fff\\W])${esc}\\s*$`, 'u');
        m = cjkRe.exec(text);
        if (m) {
          text = trimTrailingSourcePunct(text.slice(0, m.index)).trim();
          changed = true;
          break;
        }
      }

      // 英文源站：仅当前一字符为空白/标点时剥离（避免误伤 SomethingOpenAI）
      if (/^[A-Za-z0-9][A-Za-z0-9 .&+-]*$/.test(alias)) {
        const latRe = new RegExp(`(?<=[\\s|/·•・\\-–—\\uFF5C:：])${esc}\\s*$`, 'iu');
        m = latRe.exec(text);
        if (m) {
          text = trimTrailingSourcePunct(text.slice(0, m.index)).trim();
          changed = true;
          break;
        }
      }
    }
  }
  return text.trim();
}

/**
 * @param {{ title?: string; source?: string }} item
 */
export function displayNewsTitle(item) {
  return stripTrailingSource(item?.title || '', item?.source || '');
}

/** @param {{ published_at?: string }} item */
export function newsRecencyKey(item) {
  return String(item?.published_at || '');
}

/**
 * 按 published_at 新→旧；标题或 URL 撞车则丢弃旧条。
 * @template {Record<string, unknown>} T
 * @param {T[]} items
 * @returns {T[]}
 */
export function dedupeNewsItems(items) {
  const sorted = [...(items || [])].sort((a, b) => {
    const ka = newsRecencyKey(a);
    const kb = newsRecencyKey(b);
    if (ka !== kb) return ka < kb ? 1 : -1;
    return 0;
  });
  const seenUrl = new Set();
  const seenTitle = new Set();
  /** @type {T[]} */
  const out = [];
  for (const item of sorted) {
    const url = String(item.url ?? '').trim();
    const titleKey = normalizeNewsTitle(String(item.title ?? ''));
    if (url && seenUrl.has(url)) continue;
    if (titleKey && seenTitle.has(titleKey)) continue;
    if (url) seenUrl.add(url);
    if (titleKey) seenTitle.add(titleKey);
    out.push(item);
  }
  return out;
}
