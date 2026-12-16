/**
 * Product video fetch/display policy (JS mirror).
 * Keep in sync with config/video-fetch.yaml — guarded by tests/unit/video-policy.test.mjs.
 */

export const DEFAULT_MIN_VIEWS = 10_000;

/** Active categories (`video_categories` in yaml). */
export const VIDEO_CATEGORIES = {
  youtube_recent_30d: {
    platform: 'youtube',
    days: 30,
    top_count: 3,
    min_views: 10_000,
  },
  bilibili_recent_30d: {
    platform: 'bilibili',
    days: 30,
    top_count: 3,
    min_views: 10_000,
  },
};

export const VIDEO_CATEGORY_KEYS = Object.freeze(Object.keys(VIDEO_CATEGORIES));

export const VIDEO_WINDOW_DAYS = VIDEO_CATEGORIES.youtube_recent_30d.days;
export const PLATFORM_MONTHLY_TOP = VIDEO_CATEGORIES.youtube_recent_30d.top_count;
export const PLATFORM_TOTAL_CAP = PLATFORM_MONTHLY_TOP;

/** Historical batch keys → alternate keys when backfilling older daily-videos.json. */
export const LEGACY_CATEGORY_ALIASES = {
  youtube_recent_100d: ['youtube_recent_100d', 'youtube_top_views'],
  bilibili_recent_100d: ['bilibili_recent_100d', 'bilibili_top_views'],
};

/** Legacy bucket names merged when building each platform's 30d Top N. */
export const LEGACY_MERGE_BUCKET_SUFFIXES = [
  'recent_24h',
  'recent_100d',
  'top_views',
  'recent_3d',
];

const LEGACY_CATEGORY_WINDOW_HOURS = {
  youtube_recent_24h: 24,
  bilibili_recent_24h: 24,
};

/** Days window for legacy keys still present in historical batches (not in current yaml). */
const LEGACY_CATEGORY_WINDOW_DAYS = {
  youtube_recent_24h: 1,
  youtube_recent_100d: 100,
  youtube_top_views: 100,
  youtube_recent_3d: 3,
  bilibili_recent_24h: 1,
  bilibili_recent_100d: 100,
  bilibili_top_views: 100,
  bilibili_recent_3d: 3,
};

export function categoryMinViews(key) {
  const cat = VIDEO_CATEGORIES[key];
  if (cat?.min_views != null) return cat.min_views;
  return DEFAULT_MIN_VIEWS;
}

export function categoryMaxAgeMs(key) {
  if (Object.prototype.hasOwnProperty.call(LEGACY_CATEGORY_WINDOW_HOURS, key)) {
    return LEGACY_CATEGORY_WINDOW_HOURS[key] * 60 * 60 * 1000;
  }
  const cat = VIDEO_CATEGORIES[key];
  if (cat?.days != null) return cat.days * 24 * 60 * 60 * 1000;
  const legacyDays = LEGACY_CATEGORY_WINDOW_DAYS[key];
  if (legacyDays != null) return legacyDays * 24 * 60 * 60 * 1000;
  if (/_recent_24h$/.test(key)) return 24 * 60 * 60 * 1000;
  if (/_recent_3d$/.test(key)) return 3 * 24 * 60 * 60 * 1000;
  if (/_recent_30d$/.test(key)) return VIDEO_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  if (/_recent_100d$|_top_views$/.test(key)) return 100 * 24 * 60 * 60 * 1000;
  return null;
}

/** @deprecated use categoryMaxAgeMs */
export function categoryMaxDays(key) {
  const ms = categoryMaxAgeMs(key);
  return ms == null ? null : Math.round(ms / (24 * 60 * 60 * 1000));
}