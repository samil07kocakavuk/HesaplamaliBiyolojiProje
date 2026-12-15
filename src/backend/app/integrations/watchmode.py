from __future__ import annotations

import time
from dataclasses import dataclass

import httpx

from ..config import Settings


class WatchmodeError(RuntimeError):
    pass


@dataclass(frozen=True, slots=True)
class WatchmodeSource:
    name: str
    url: str
    kind: str


_TITLE_CACHE: dict[tuple[str, int], tuple[float, int | None]] = {}
_SOURCES_CACHE: dict[tuple[int, str], tuple[float, list[WatchmodeSource]]] = {}
_TTL_SECONDS = 21600


class WatchmodeClient:
    BASE_URL = "https://api.watchmode.com/v1"

    def __init__(self, http: httpx.AsyncClient, settings: Settings) -> None:
        self.http = http
        self.settings = settings

    def _headers(self) -> dict[str, str]:
        if not self.settings.watchmode_api_key:
            raise WatchmodeError("WATCHMODE_API_KEY doldurulmalı.")
        return {"X-API-Key": self.settings.watchmode_api_key}

    async def _title_id(self, category: str, tmdb_id: int) -> int | None:
        cache_key = (category, tmdb_id)
        cached = _TITLE_CACHE.get(cache_key)
        if cached is not None and time.monotonic() - cached[0] < _TTL_SECONDS:
            return cached[1]
        field = "tmdb_tv_id" if category == "series" else "tmdb_movie_id"
        try:
            response = await self.http.get(
                f"{self.BASE_URL}/search/",
                params={"search_field": field, "search_value": str(tmdb_id)},
                headers=self._headers(),
                timeout=12.0,
            )
            if response.status_code != 200:
                return None
            results = response.json().get("title_results") or []
            title_id = int(results[0]["id"]) if results else None
        except (WatchmodeError, httpx.HTTPError, KeyError, TypeError, ValueError):
            return None
        _TITLE_CACHE[cache_key] = (time.monotonic(), title_id)
        return title_id

    async def sources(
        self, category: str, tmdb_id: int, region: str
    ) -> list[WatchmodeSource]:
        if not self.settings.watchmode_api_key:
            return []
        title_id = await self._title_id(category, tmdb_id)
        if title_id is None:
            return []
        cache_key = (title_id, region.upper())
        cached = _SOURCES_CACHE.get(cache_key)
        if cached is not None and time.monotonic() - cached[0] < _TTL_SECONDS:
            return list(cached[1])
        try:
            response = await self.http.get(
                f"{self.BASE_URL}/title/{title_id}/sources/",
                params={"regions": region.upper()},
                headers=self._headers(),
                timeout=12.0,
            )
            if response.status_code != 200:
                return []
            rows = response.json()
        except (WatchmodeError, httpx.HTTPError):
            return []
        if not isinstance(rows, list):
            return []
        priority = {"sub": 0, "free": 1, "ads": 2, "rent": 3, "buy": 4}
        rows = sorted(
            (row for row in rows if isinstance(row, dict)),
            key=lambda row: priority.get(str(row.get("type") or ""), 9),
        )
        sources: list[WatchmodeSource] = []
        seen: set[str] = set()
        for row in rows:
            name = str(row.get("name") or "").strip()
            url = str(row.get("web_url") or "").strip()
            region_value = str(row.get("region") or "").upper()
            if not name or not url or region_value != region.upper():
                continue
            key = name.casefold()
            if key in seen:
                continue
            seen.add(key)
            sources.append(
                WatchmodeSource(
                    name=name,
                    url=url,
                    kind=str(row.get("type") or ""),
                )
            )
            if len(sources) >= 10:
                break
        _SOURCES_CACHE[cache_key] = (time.monotonic(), sources)
        return list(sources)
