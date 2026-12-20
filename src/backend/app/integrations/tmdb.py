from __future__ import annotations

import asyncio
from typing import Any, Literal

import httpx

from ..config import Settings
from ..facts import MediaFacts, age_reason_fallback, normalize_age_rating
from ..models import Comment, Media, is_released
from ..text import clean_text

CatalogueCategory = Literal["movie", "series"]


class TMDBError(RuntimeError):
    pass


class TMDBClient:
    BASE_URL = "https://api.themoviedb.org/3"
    IMAGE_BASE = "https://image.tmdb.org/t/p/w500"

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

    @classmethod
    def _media_from_payload(
        cls, payload: dict[str, Any], category: CatalogueCategory
    ) -> Media:
        series = category == "series"
        image_path = payload.get("poster_path") or ""
        return Media(
            source="tmdb",
            external_id=str(payload["id"]),
            category=category,
            title=payload.get("name" if series else "title", ""),
            release_date=payload.get(
                "first_air_date" if series else "release_date", ""
            ),
            original_title=payload.get(
                "original_name" if series else "original_title", ""
            ),
            image_url=f"{cls.IMAGE_BASE}{image_path}" if image_path else "",
            popularity=float(payload.get("popularity") or 0),
            vote_count=int(payload.get("vote_count") or 0),
        )

    async def search(
        self, category: CatalogueCategory, title: str, year: int | None = None
    ) -> list[Media]:
        if category not in {"movie", "series"}:
            raise TMDBError(f"TMDB bu kategoriyi desteklemiyor: {category}")
        params: dict[str, Any] = {
            "query": title,
            "language": "en-US",
            "include_adult": "false",
        }
        params.update(self._params())
        if year:
            params["year" if category == "movie" else "first_air_date_year"] = year
        response = await self.http.get(
            f"{self.BASE_URL}/search/{'tv' if category == 'series' else 'movie'}",
            params=params,
            headers=self._headers(),
        )
        response.raise_for_status()
        media = [
            self._media_from_payload(item, category)
            for item in response.json().get("results", [])
        ]
        media = [item for item in media if is_released(item.release_date)]
        media.sort(key=lambda item: (item.vote_count, item.popularity), reverse=True)
        return media[:10]

    async def popular_page(
        self, category: CatalogueCategory, page: int, limit: int = 20
    ) -> list[Media]:
        if category not in {"movie", "series"}:
            raise TMDBError(f"TMDB bu kategoriyi desteklemiyor: {category}")
        params: dict[str, Any] = {"language": "en-US", "page": page}
        params.update(self._params())
        endpoint = "tv" if category == "series" else "movie"
        response = await self.http.get(
            f"{self.BASE_URL}/{endpoint}/popular",
            params=params,
            headers=self._headers(),
        )
        response.raise_for_status()
        return [
            self._media_from_payload(item, category)
            for item in response.json().get("results", [])
            if is_released(item.get("release_date") or item.get("first_air_date") or "")
        ][:limit]

    async def popular(self, category: CatalogueCategory, limit: int = 18) -> list[Media]:
        if category not in {"movie", "series"}:
            raise TMDBError(f"TMDB bu kategoriyi desteklemiyor: {category}")
        pages = min(3, max(1, (limit + 19) // 20))
        base_params: dict[str, Any] = {"language": "en-US"}
        base_params.update(self._params())
        endpoint = "tv" if category == "series" else "movie"
        responses = await asyncio.gather(
            *(
                self.http.get(
                    f"{self.BASE_URL}/{endpoint}/popular",
                    params={**base_params, "page": page},
                    headers=self._headers(),
                )
                for page in range(1, pages + 1)
            )
        )
        media: list[Media] = []
        seen: set[str] = set()
        for response in responses:
            response.raise_for_status()
            for item in response.json().get("results", []):
                entry = self._media_from_payload(item, category)
                if entry.external_id in seen:
                    continue
                seen.add(entry.external_id)
                media.append(entry)
        media = [entry for entry in media if is_released(entry.release_date)]
        return media[:limit]

    async def recommendations(
        self, category: CatalogueCategory, external_id: int, limit: int = 5
    ) -> list[Media]:
        if category not in {"movie", "series"}:
            raise TMDBError(f"TMDB bu kategoriyi desteklemiyor: {category}")
        params: dict[str, Any] = {"language": "en-US", "page": 1}
        params.update(self._params())
        endpoint = "tv" if category == "series" else "movie"
        response = await self.http.get(
            f"{self.BASE_URL}/{endpoint}/{external_id}/recommendations",
            params=params,
            headers=self._headers(),
        )
        response.raise_for_status()
        return [
            self._media_from_payload(item, category)
            for item in response.json().get("results", [])
            if is_released(item.get("release_date") or item.get("first_air_date") or "")
        ][:limit]

    async def get(self, category: CatalogueCategory, external_id: int) -> Media:
        if category not in {"movie", "series"}:
            raise TMDBError(f"TMDB bu kategoriyi desteklemiyor: {category}")
        params: dict[str, Any] = {"language": "en-US"}
        params.update(self._params())
        endpoint = "tv" if category == "series" else "movie"
        response = await self.http.get(
            f"{self.BASE_URL}/{endpoint}/{external_id}",
            params=params,
            headers=self._headers(),
        )
        if response.status_code == 404:
            label = "dizi" if category == "series" else "film"
            raise TMDBError(f"TMDB {label} bulunamadı: {external_id}")
        response.raise_for_status()
        media = self._media_from_payload(response.json(), category)
        if not is_released(media.release_date):
            label = "dizi" if category == "series" else "film"
            raise TMDBError(f"TMDB {label} henüz yayınlanmadı: {external_id}")
        return media


    async def facts(
        self,
        category: CatalogueCategory,
        external_id: int,
        region: str = "TR",
        language: str = "tr",
    ) -> MediaFacts:
        if category not in {"movie", "series"}:
            raise TMDBError(f"TMDB bu kategoriyi desteklemiyor: {category}")
        reg = (region or "TR").strip().upper() or "TR"
        params: dict[str, Any] = {"language": "en-US"}
        params.update(self._params())
        endpoint = "tv" if category == "series" else "movie"
        detail_url = f"{self.BASE_URL}/{endpoint}/{external_id}"
        rating_url = (
            f"{detail_url}/content_ratings"
            if category == "series"
            else f"{detail_url}/release_dates"
        )
        providers_url = f"{detail_url}/watch/providers"

        detail_response, rating_response, provider_response = await asyncio.gather(
            self.http.get(detail_url, params=params, headers=self._headers()),
            self.http.get(rating_url, params=params, headers=self._headers()),
            self.http.get(
                providers_url,
                params={**self._params(), "watch_region": reg},
                headers=self._headers(),
            ),
            return_exceptions=True,
        )
        if isinstance(detail_response, Exception):
            raise TMDBError(f"TMDB detayları alınamadı: {external_id}")
        detail_response.raise_for_status()
        detail = detail_response.json()

        genres = [
            str(item.get("name"))
            for item in detail.get("genres", [])
            if item.get("name")
        ]
        runtime = detail.get("runtime")
        seasons = detail.get("number_of_seasons")
        episodes = detail.get("number_of_episodes")
        if category == "series":
            run_times = detail.get("episode_run_time") or []
            runtime = (
                run_times[0]
                if run_times
                else (detail.get("last_episode_to_air") or {}).get("runtime")
            )
            seasons = int(seasons) if seasons is not None else None
            episodes = int(episodes) if episodes is not None else None

        age_rating = ""
        age_reasons: list[str] = []
        preferred = list(dict.fromkeys([reg, "TR", "US", "GB", "DE"]))
        if not isinstance(rating_response, Exception):
            rating_response.raise_for_status()
            rating_payload = rating_response.json()
            if category == "series":
                rows = rating_payload.get("results", [])
                selected = min(
                    rows,
                    key=lambda row: preferred.index(row.get("iso_3166_1"))
                    if row.get("iso_3166_1") in preferred
                    else len(preferred),
                    default=None,
                )
                if selected and selected.get("rating"):
                    age_rating = str(selected["rating"])
                for row in rows:
                    for descriptor in row.get("descriptors") or []:
                        if descriptor and descriptor not in age_reasons:
                            age_reasons.append(str(descriptor))
            else:
                rows = rating_payload.get("results", [])
                chosen = None
                for country in preferred:
                    for row in rows:
                        if row.get("iso_3166_1") != country:
                            continue
                        for release in row.get("release_dates", []):
                            if release.get("certification"):
                                chosen = release
                                break
                        if chosen:
                            break
                    if chosen:
                        break
                if chosen:
                    age_rating = str(chosen.get("certification") or "")
                for row in rows:
                    for release in row.get("release_dates", []):
                        for descriptor in release.get("descriptors") or []:
                            if descriptor and descriptor not in age_reasons:
                                age_reasons.append(str(descriptor))

        streaming: list[str] = []
        if not isinstance(provider_response, Exception):
            provider_response.raise_for_status()
            regions = provider_response.json().get("results", {})
            region_data = (
                regions.get(reg) or regions.get("TR") or regions.get("US") or {}
            )
            for key in ("flatrate", "free", "ads", "rent", "buy"):
                for provider in region_data.get(key, []) or []:
                    name = provider.get("provider_name")
                    if name and name not in streaming:
                        streaming.append(str(name))
                if streaming:
                    break

        age_rating = normalize_age_rating(age_rating)
        if age_rating and not age_reasons:
            fallback = age_reason_fallback(age_rating, language=language)
            if fallback:
                age_reasons.append(fallback)
        return MediaFacts(
            genres=genres,
            age_rating=age_rating,
            age_reasons=age_reasons[:5],
            runtime_minutes=int(runtime) if runtime else None,
            seasons=seasons,
            episodes=episodes,
            streaming_services=streaming[:5],
        )

    async def reviews(
        self,
        category: CatalogueCategory,
        external_id: int,
        language: str = "en-US",
        limit: int = 30,
    ) -> list[Comment]:
        if category not in {"movie", "series"}:
            raise TMDBError(f"TMDB bu kategoriyi desteklemiyor: {category}")
        params: dict[str, Any] = {"language": language, "page": 1}
        params.update(self._params())
        endpoint = "tv" if category == "series" else "movie"
        response = await self.http.get(
            f"{self.BASE_URL}/{endpoint}/{external_id}/reviews",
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
