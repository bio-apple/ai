"""Product video policy (Python mirror). Keep in sync with config/video-fetch.yaml."""

from __future__ import annotations

DEFAULT_MIN_VIEWS = 10_000
PLATFORM_TOTAL_CAP = 3

ACTIVE_CATEGORY_KEYS = (
    "youtube_recent_30d",
    "bilibili_recent_30d",
)

# Historical batch keys not listed in current yaml `video_categories`.
LEGACY_CATEGORY_WINDOW_DAYS: dict[str, int] = {
    "youtube_recent_24h": 1,
    "youtube_recent_100d": 100,
    "youtube_top_views": 100,
    "youtube_recent_3d": 3,
    "bilibili_recent_24h": 1,
    "bilibili_recent_100d": 100,
    "bilibili_top_views": 100,
    "bilibili_recent_3d": 3,
}

LEGACY_MERGE_BUCKET_SUFFIXES = (
    "recent_24h",
    "recent_100d",
    "top_views",
    "recent_3d",
)