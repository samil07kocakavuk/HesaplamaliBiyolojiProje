from __future__ import annotations

import httpx

from ..config import Settings
from ..models import Comment
from ..text import clean_text


class TraktError(RuntimeError):
    pass


class TraktClient:
    BASE_URL = "https://api.trakt.tv"

    def __init__(self, http: httpx.AsyncClient, settings: Settings) -> None:
        self.http = http
        self.settings = settings

    def _headers(self) -> dict[str, str]:
        if not self.settings.trakt_client_id:
            raise TraktError("TRAKT_CLIENT_ID doldurulmalı.")
        return {
            "Content-Type": "application/json",
            "trakt-api-version": "2",
            "trakt-api-key": self.settings.trakt_client_id,
        }

    async def comments_for_tmdb(self, tmdb_id: int, limit: int = 30) -> list[Comment]:
        headers = self._headers()
        search = await self.http.get(
            f"{self.BASE_URL}/search/tmdb/{tmdb_id}",
            params={"type": "movie"},
            headers=headers,
        )
        search.raise_for_status()
        matches = search.json()
        if not matches:
            return []
        trakt_id = matches[0]["movie"]["ids"]["trakt"]

        response = await self.http.get(
            f"{self.BASE_URL}/movies/{trakt_id}/comments",
            params={"limit": min(limit, 100), "sort": "likes"},
            headers=headers,
        )
        response.raise_for_status()
        comments: list[Comment] = []
        for item in response.json()[:limit]:
            text = clean_text(item.get("comment", ""))
            comment_id = item.get("id")
            if not text or not comment_id:
                continue
            comments.append(
                Comment(
                    source="trakt",
                    text=text,
                    url=f"https://trakt.tv/comments/{comment_id}",
                    author=(item.get("user") or {}).get("username", ""),
                    created_at=item.get("created_at", ""),
                    likes=int(item.get("likes") or 0),
                )
            )
        return comments
