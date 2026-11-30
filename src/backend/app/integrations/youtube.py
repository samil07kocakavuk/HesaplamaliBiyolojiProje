from __future__ import annotations

import httpx

from ..config import Settings
from ..models import Category, Comment
from ..text import clean_text


class YouTubeError(RuntimeError):
    pass


class YouTubeClient:
    BASE_URL = "https://www.googleapis.com/youtube/v3"

    def __init__(self, http: httpx.AsyncClient, settings: Settings) -> None:
        self.http = http
        self.settings = settings

    def _key(self) -> str:
        if not self.settings.youtube_api_key:
            raise YouTubeError("YOUTUBE_API_KEY doldurulmalı.")
        return self.settings.youtube_api_key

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
