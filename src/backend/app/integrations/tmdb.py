from __future__ import annotations

from typing import Any

import httpx

from ..config import Settings
from ..models import Comment, Movie
from ..text import clean_text


class TMDBError(RuntimeError):
    pass


class TMDBClient:
    BASE_URL = "https://api.themoviedb.org/3"

    def __init__(self, http: httpx.AsyncClient, settings: Settings) -> None:
        self.http = http
        self.settings = settings

    def _headers(self) -> dict[str, str]:
        if self.settings.tmdb_read_token:
            return {
                "Authorization": f"Bearer {self.settings.tmdb_read_token}",
                "accept": "application/json",
            }
        return {"accept": "application/json"}

    def _params(self) -> dict[str, str]:
        if self.settings.tmdb_read_token:
            return {}
        if self.settings.tmdb_api_key:
            return {"api_key": self.settings.tmdb_api_key}
        raise TMDBError("TMDB_READ_TOKEN veya TMDB_API_KEY doldurulmalı.")

    @staticmethod
    def _movie_from_payload(payload: dict[str, Any]) -> Movie:
        return Movie(
            tmdb_id=int(payload["id"]),
            title=payload.get("title", ""),
            release_date=payload.get("release_date", ""),
            original_title=payload.get("original_title", ""),
            poster_path=payload.get("poster_path") or "",
            popularity=float(payload.get("popularity") or 0),
            vote_count=int(payload.get("vote_count") or 0),
        )

    async def search_movies(self, title: str, year: int | None = None) -> list[Movie]:
        params: dict[str, Any] = {
            "query": title,
            "language": "en-US",
            "include_adult": "false",
        }
        params.update(self._params())
        if year:
            params["year"] = year
        response = await self.http.get(
            f"{self.BASE_URL}/search/movie", params=params, headers=self._headers()
        )
        response.raise_for_status()
        movies = [
            self._movie_from_payload(item)
            for item in response.json().get("results", [])
        ]
        movies.sort(key=lambda movie: (movie.vote_count, movie.popularity), reverse=True)
        return movies[:10]

    async def search_movie(self, title: str, year: int | None = None) -> Movie:
        movies = await self.search_movies(title, year)
        if not movies:
            raise TMDBError(f"TMDB'de film bulunamadı: {title} ({year})")
        return movies[0]

    async def get_movie(self, movie_id: int) -> Movie:
        params: dict[str, Any] = {"language": "en-US"}
        params.update(self._params())
        response = await self.http.get(
            f"{self.BASE_URL}/movie/{movie_id}",
            params=params,
            headers=self._headers(),
        )
        if response.status_code == 404:
            raise TMDBError(f"TMDB film bulunamadı: {movie_id}")
        response.raise_for_status()
        return self._movie_from_payload(response.json())

    async def reviews(
        self, movie_id: int, language: str = "en-US", limit: int = 30
    ) -> list[Comment]:
        params: dict[str, Any] = {"language": language, "page": 1}
        params.update(self._params())
        response = await self.http.get(
            f"{self.BASE_URL}/movie/{movie_id}/reviews",
            params=params,
            headers=self._headers(),
        )
        response.raise_for_status()
        comments: list[Comment] = []
        for item in response.json().get("results", [])[:limit]:
            text = clean_text(item.get("content", ""))
            url = item.get("url", "")
            if text and url:
                comments.append(
                    Comment(
                        source="tmdb",
                        text=text,
                        url=url,
                        author=item.get("author", ""),
                        created_at=item.get("created_at", ""),
                    )
                )
        return comments
