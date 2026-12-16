/**
 * 将 lib/news-normalize.js 挂到 window.BioAI（须在 news.js 之前以 type=module 加载）。
 */
import {
  dedupeNewsItems,
  displayNewsTitle,
  normalizeNewsTitle,
  stripTrailingSource,
} from './news-normalize.js';

const BioAI = (window.BioAI = window.BioAI || {});
BioAI.dedupeNewsItems = dedupeNewsItems;
BioAI.displayNewsTitle = displayNewsTitle;
BioAI.normalizeNewsTitle = normalizeNewsTitle;
BioAI.stripTrailingSource = stripTrailingSource;
