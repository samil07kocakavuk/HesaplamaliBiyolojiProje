from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from typing import Literal

Category = Literal["movie", "series", "game"]
MediaSource = Literal["tmdb", "steam"]
SourceName = Literal["tmdb", "trakt", "youtube", "steam", "web"]


@dataclass(frozen=True, slots=True)
class Media:
    """A movie, series, or game resolved from an external catalogue."""

    source: MediaSource
    external_id: str
    category: Category
    title: str
    release_date: str = ""
    original_title: str = ""
    image_url: str = ""
    popularity: float = 0.0
    vote_count: int = 0


def release_year(value: str) -> int | None:
    match = re.search(r"\b(?:18|19|20)\d{2}\b", value or "")
    return int(match.group(0)) if match else None


def is_released(value: str, today: date | None = None) -> bool:
    """Return False for future or unknown release dates."""
    text = (value or "").strip()
    if not text:
        return False
    today = today or date.today()
    full_date = re.search(r"(\d{4})-(\d{2})-(\d{2})", text)
    if full_date:
        try:
            return date(
                int(full_date.group(1)),
                int(full_date.group(2)),
                int(full_date.group(3)),
            ) <= today
        except ValueError:
            pass
    year = release_year(text)
    return year is not None and year <= today.year


@dataclass(frozen=True, slots=True)
class Comment:
    source: SourceName
    text: str
    url: str
    author: str = ""
    created_at: str = ""
    likes: int = 0

    def for_prompt(self) -> dict[str, object]:
        return {
            "source": self.source,
            "text": self.text[:800],
            "url": self.url,
            "likes": self.likes,
        }
