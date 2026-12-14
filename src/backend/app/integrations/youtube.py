from __future__ import annotations

import time

import httpx

from ..config import Settings
from ..models import Category, Comment
from ..text import clean_text


class YouTubeError(RuntimeError):
    pass


_TRAILER_CACHE: dict[tuple[str, int | None, str], tuple[float, str]] = {}


class YouTubeClient:
    BASE_URL = "https://www.googleapis.com/youtube/v3"

    def __init__(self, http: httpx.AsyncClient, settings: Settings) -> None:
        self.http = http
        self.settings = settings

    def _key(self) -> str:
        if not self.settings.youtube_api_key:
            raise YouTubeError("YOUTUBE_API_KEY doldurulmalı.")
        return self.settings.youtube_api_key

    async def search_trailer(
        self,
        title: str,
        year: int | None = None,
        category: Category = "game",
    ) -> str:
        """Return a YouTube trailer key from the official Data API, or empty."""
        cache_key = (title.casefold(), year, category)
        cached = _TRAILER_CACHE.get(cache_key)
        if cached is not None and time.monotonic() - cached[0] < 86400:
            return cached[1]
        label = {"movie": "movie", "series": "series", "game": "game"}[category]
        try:
            response = await self.http.get(
                f"{self.BASE_URL}/search",
                params={
                    "part": "snippet",
                    "q": f"{title} {year or ''} official {label} trailer".strip(),
                    "type": "video",
                    "videoEmbeddable": "true",
                    "maxResults": 5,
                    "key": self._key(),
                },
                timeout=12.0,
            )
            response.raise_for_status()
            for item in response.json().get("items", []):
                video_id = (item.get("id") or {}).get("videoId")
                if video_id:
                    _TRAILER_CACHE[cache_key] = (time.monotonic(), str(video_id))
                    return str(video_id)
        except (YouTubeError, httpx.HTTPError):
            pass
        _TRAILER_CACHE[cache_key] = (time.monotonic(), "")
        return ""

    async def comments_for_title(
        self,
        title: str,
        year: int | None = None,
        category: Category = "movie",
        per_source: int = 30,
        max_videos: int = 5,
    ) -> list[Comment]:
        label = {"movie": "movie", "series": "TV series", "game": "game"}[category]
        query = f"{title} {year or ''} {label} review".strip()
        search = await self.http.get(
            f"{self.BASE_URL}/search",
            params={
                "part": "snippet",
                "q": query,
                "type": "video",
                "maxResults": max_videos,
                "key": self._key(),
            },
        )
        search.raise_for_status()
        video_ids = [
            item["id"]["videoId"]
            for item in search.json().get("items", [])
            if item.get("id", {}).get("videoId")
        ]

        comments: list[Comment] = []
        for video_id in video_ids:
            remaining = per_source - len(comments)
            if remaining <= 0:
                break
            per_video = max(1, min(20, remaining))
            response = await self.http.get(
                f"{self.BASE_URL}/commentThreads",
                params={
                    "part": "snippet",
                    "videoId": video_id,
                    "maxResults": per_video,
                    "order": "relevance",
                    "textFormat": "plainText",
                    "key": self._key(),
                },
            )
            if response.status_code == 403:
                continue
            response.raise_for_status()
            for item in response.json().get("items", []):
                if len(comments) >= per_source:
                    break
                thread = item["snippet"]["topLevelComment"]
                snippet = thread["snippet"]
                text = clean_text(
                    snippet.get("textOriginal") or snippet.get("textDisplay", "")
                )
                if not text:
                    continue
                comments.append(
                    Comment(
                        source="youtube",
                        text=text,
                        url=f"https://www.youtube.com/watch?v={video_id}&lc={thread['id']}",
                        author=snippet.get("authorDisplayName", ""),
                        created_at=snippet.get("publishedAt", ""),
                        likes=int(snippet.get("likeCount") or 0),
                    )
                )
        return comments
