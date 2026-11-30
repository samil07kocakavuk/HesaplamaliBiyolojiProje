from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

SourceName = Literal["tmdb", "trakt", "youtube"]


@dataclass(frozen=True, slots=True)
class Movie:
    tmdb_id: int
    title: str
    release_date: str = ""
    original_title: str = ""
    poster_path: str = ""
    popularity: float = 0.0
    vote_count: int = 0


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
