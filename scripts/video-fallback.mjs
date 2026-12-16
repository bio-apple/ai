/**
 * Category fallback for daily-videos batches (build + unit tests).
 * Policy thresholds: lib/video-policy.js (yaml source of truth).
 */

import {
  LEGACY_CATEGORY_ALIASES,
  categoryMaxAgeMs,
  categoryMaxDays,
  categoryMinViews,
} from '../lib/video-policy.js';

export { categoryMaxAgeMs, categoryMaxDays, categoryMinViews };

function intViews(v) {
  return Number.parseInt(String(v?.views ?? 0), 10) || 0;
}

function publishedMs(v) {
  const raw = v?.published_at;
  if (!raw) return NaN;
  const t = Date.parse(raw);
  return Number.isFinite(t) ? t : NaN;
}

export function filterVideosForCategory(videos, key, nowMs = Date.now()) {
  const min = categoryMinViews(key);
  const maxAgeMs = categoryMaxAgeMs(key);
  return (videos || []).filter((v) => {
    if (intViews(v) < min) return false;
    if (maxAgeMs == null) return true;
    const t = publishedMs(v);
    if (!Number.isFinite(t)) return false;
    return nowMs - t <= maxAgeMs;
  });
}

/** @deprecated use filterVideosForCategory */
export function filterVideosByMinViews(videos, key) {
  return filterVideosForCategory(videos, key);
}

function categoryVideosFromBatch(cats, key, nowMs = Date.now()) {
  for (const alias of LEGACY_CATEGORY_ALIASES[key] || [key]) {
    const videos = filterVideosForCategory(cats?.[alias]?.videos || [], key, nowMs);
    if (videos.length) return videos;
  }
  return filterVideosForCategory(cats?.[key]?.videos || [], key, nowMs);
}

/** @param {Array<Record<string, unknown>> | null | undefined} batches */
export function withCategoryFallback(batches, nowMs = Date.now()) {
  if (!Array.isArray(batches) || !batches.length) return null;
  const latest = batches[0];
  if (!latest?.categories) return latest;

  const categories = {};
  let fallbackCount = 0;
  for (const key of Object.keys(latest.categories)) {
    const cat = latest.categories[key] || {};
    const videos = filterVideosForCategory(cat.videos || [], key, nowMs);
    if (videos.length) {
      categories[key] = { ...cat, videos: videos.map((v) => ({ ...v })) };
      continue;
    }
    let filled = null;
    let fromDate = null;
    for (let i = 1; i < batches.length; i += 1) {
      const prevVideos = categoryVideosFromBatch(batches[i]?.categories || {}, key, nowMs);
      if (prevVideos.length) {
        filled = prevVideos;
        fromDate = batches[i].date || null;
        break;
      }
    }
    if (filled) {
      fallbackCount += 1;
      categories[key] = {
        ...cat,
        videos: filled.map((v) => ({ ...v })),
        fallback_from: fromDate,
      };
    } else {
      categories[key] = { ...cat, videos: [] };
    }
  }
  return { ...latest, categories, _fallback_count: fallbackCount };
}
