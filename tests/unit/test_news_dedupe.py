"""news_dedupe 轻量单测（stdlib unittest，无额外依赖）。"""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

from news_dedupe import (  # noqa: E402
    assert_news_unique,
    dedupe_news_items,
    find_news_duplicates,
    normalize_news_title,
    strip_trailing_source,
)

_FIXTURES = json.loads(
    (ROOT / "tests" / "fixtures" / "news-normalize.json").read_text(encoding="utf-8")
)


class NewsDedupeTest(unittest.TestCase):
    def test_fixture_normalize_news_title(self):
        for row in _FIXTURES["normalize_news_title"]:
            self.assertEqual(normalize_news_title(row["title"]), row["expected"])

    def test_fixture_strip_trailing_source(self):
        for row in _FIXTURES["strip_trailing_source"]:
            self.assertEqual(
                strip_trailing_source(row["title"], row.get("source", "")),
                row["expected"],
                msg=row,
            )

    def test_fixture_dedupe_news_items(self):
        for row in _FIXTURES["dedupe_news_items"]:
            out = dedupe_news_items(row["items"])
            self.assertEqual(len(out), len(row["expected"]), row.get("label"))
            for got, want in zip(out, row["expected"], strict=True):
                self.assertEqual(got["title"], want["title"])
                self.assertEqual(got["url"], want["url"])

    def test_find_duplicates_and_assert(self):
        items = [
            {"title": "dup", "url": "https://a", "published_at": "2026-01-01"},
            {"title": "dup", "url": "https://b", "published_at": "2026-01-02"},
        ]
        problems = find_news_duplicates(items)
        self.assertTrue(any("标题重复" in p for p in problems))
        with self.assertRaises(ValueError):
            assert_news_unique(items)

    def test_unique_assert_ok(self):
        assert_news_unique(
            [
                {"title": "x", "url": "https://x", "published_at": "2026-01-01"},
                {"title": "y", "url": "https://y", "published_at": "2026-01-02"},
            ]
        )


if __name__ == "__main__":
    unittest.main()
