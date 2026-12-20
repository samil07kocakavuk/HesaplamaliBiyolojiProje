from __future__ import annotations

import asyncio
import json
import re
import time
from datetime import datetime, timezone

import httpx

from ..config import Settings
from ..facts import MediaFacts, age_reason_fallback, normalize_age_rating
from ..models import Comment, Media, is_released, release_year
from ..text import clean_text


class SteamError(RuntimeError):
    pass


_TOP_LIST_CACHE: dict[str, tuple[float, list[dict]]] = {}
_STORE_DETAILS_CACHE: dict[tuple[int, str, str], tuple[float, dict]] = {}
_STEAMSPY_INDEX_CACHE: tuple[float, list[dict]] | None = None
_SEARCH_CACHE: dict[tuple[str, int, int | None], tuple[float, list[Media]]] = {}
_SUGGEST_CACHE: dict[tuple[str, int], tuple[float, list[Media]]] = {}


class SteamClient:
    STORE_BROWSE_URL = "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/"
    ASSET_BASE = "https://shared.akamai.steamstatic.com/store_item_assets/"
    TRAILER_BASE = "https://video.akamai.steamstatic.com/store_trailers/"
    WEB_API_URL = "https://api.steampowered.com"
    NON_GAME_TITLE_TOKENS = (
        "steam machine",
        "steam deck",
        "steam controller",
        "steam link",
        "valve index",
        "crosshair",
        "wallpaper engine",
        "lossless scaling",
        "soundtrack",
        "season pass",
        "artbook",
        "art book",
        "expansion pass",
        "upgrade pack",
    )

    def __init__(self, http: httpx.AsyncClient, settings: Settings) -> None:
        self.http = http
        self.settings = settings

    async def _get_with_retry(
        self,
        url: str,
        *,
        params: dict | None = None,
        headers: dict | None = None,
        timeout: float = 15.0,
    ) -> httpx.Response:
        retryable = {429, 500, 502, 503, 504}
        response: httpx.Response | None = None
        for attempt in range(3):
            try:
                response = await self.http.get(
                    url,
                    params=params,
                    headers=headers,
                    timeout=timeout,
                )
            except httpx.TransportError:
                if attempt == 2:
                    raise
                await asyncio.sleep(0.4 * 2**attempt)
                continue
            if response.status_code not in retryable or attempt == 2:
                return response
            await asyncio.sleep(0.4 * 2**attempt)
        return response  # type: ignore[return-value]

    @classmethod
    def _normalize_store_item(cls, item: dict, app_id: int) -> dict:
        assets = item.get("assets") or {}
        asset_format = str(assets.get("asset_url_format") or "")
        header = str(assets.get("header") or "")
        header_url = (
            f"{cls.ASSET_BASE}{asset_format.replace('${FILENAME}', header)}"
            if asset_format and header
            else ""
        )
        release_raw = (item.get("release") or {}).get("steam_release_date")
        release_date = ""
        if release_raw:
            try:
                release_date = datetime.fromtimestamp(
                    int(release_raw), tz=timezone.utc
                ).strftime("%b %d, %Y")
            except (TypeError, ValueError, OSError):
                release_date = ""
        rating = item.get("game_rating") or {}
        ratings: dict[str, dict] = {}
        agency_names = {1: "esrb", 2: "pegi", 3: "usk"}
        agency = agency_names.get(int(rating.get("agency") or 0))
        if agency and rating.get("rating"):
            ratings[agency] = {
                "rating": str(rating.get("rating") or ""),
                "descriptors": "\r\n".join(
                    str(value) for value in (rating.get("descriptors") or [])
                ),
                "required_age": str(rating.get("required_age") or ""),
            }
        movies: list[dict] = []
        trailers = item.get("trailers") or {}
        for trailer in [
            *(trailers.get("highlights") or []),
            *(trailers.get("other_trailers") or []),
        ]:
            hls = next(
                (
                    str(row.get("cdn_path"))
                    for row in (trailer.get("adaptive_trailers") or [])
                    if row.get("encoding") == "hls_h264" and row.get("cdn_path")
                ),
                "",
            )
            if hls:
                movies.append(
                    {
                        "name": str(trailer.get("trailer_name") or ""),
                        "hls_h264": f"{cls.TRAILER_BASE}{hls}",
                    }
                )
        screenshots = [
            f"{cls.ASSET_BASE}{row.get('filename')}"
            for bucket in ("all_ages_screenshots", "mature_content_screenshots")
            for row in ((item.get("screenshots") or {}).get(bucket) or [])
            if isinstance(row, dict) and row.get("filename")
        ]
        info = item.get("basic_info") or {}
        platform_raw = item.get("platforms") or {}
        return {
            "type": "game" if item.get("item_type") in {0, None} else "other",
            "name": str(item.get("name") or ""),
            "release_date": {"date": release_date, "coming_soon": False},
            "header_image": header_url,
            "short_description": str(info.get("short_description") or ""),
            "developers": [
                str(row.get("name"))
                for row in (info.get("developers") or [])
                if isinstance(row, dict) and row.get("name")
            ],
            "publishers": [
                str(row.get("name"))
                for row in (info.get("publishers") or [])
                if isinstance(row, dict) and row.get("name")
            ],
            "platforms": {
                "windows": bool(platform_raw.get("windows")),
                "mac": bool(platform_raw.get("mac")),
                "linux": bool(platform_raw.get("linux")),
            },
            "movies": movies,
            "screenshots": [{"path_full": url} for url in screenshots],
            "ratings": ratings,
            "required_age": int(rating.get("required_age") or 0),
            "content_descriptors": {
                "notes": "\r\n".join(
                    str(value) for value in (rating.get("descriptors") or [])
                )
            },
            "background_raw": (
                f"{cls.ASSET_BASE}{assets.get('raw_page_background')}"
                if assets.get("raw_page_background")
                else ""
            ),
            "is_free": False,
            "genres": [],
            "categories": [],
            "recommendations": {},
            "metacritic": {},
        }

    async def _store_browse_items(
        self,
        app_ids: list[int],
        language: str = "english",
        country: str = "US",
    ) -> dict[int, dict]:
        unique_ids = list(dict.fromkeys(app_ids))
        result: dict[int, dict] = {}
        missing: list[int] = []
        cache_lang = language.casefold()
        cache_country = country.upper()
        now = time.monotonic()
        for app_id in unique_ids:
            cached = _STORE_DETAILS_CACHE.get((app_id, cache_lang, cache_country))
            if cached is not None and now - cached[0] < 600:
                result[app_id] = cached[1]
            else:
                missing.append(app_id)
        if missing:
            payload = {
                "ids": [{"appid": app_id} for app_id in missing],
                "context": {
                    "language": language,
                    "country_code": cache_country,
                },
                "data_request": {
                    "include_assets": True,
                    "include_release": True,
                    "include_platforms": True,
                    "include_screenshots": True,
                    "include_trailers": True,
                    "include_ratings": True,
                    "include_basic_info": True,
                },
            }
            response = await self._get_with_retry(
                self.STORE_BROWSE_URL,
                params={"input_json": json.dumps(payload)},
                timeout=15.0,
            )
            response.raise_for_status()
            rows = (response.json().get("response") or {}).get("store_items") or []
            for row in rows:
                if not isinstance(row, dict):
                    continue
                app_id = int(row.get("appid") or 0)
                if not app_id:
                    continue
                normalized = self._normalize_store_item(row, app_id)
                _STORE_DETAILS_CACHE[(app_id, cache_lang, cache_country)] = (
                    time.monotonic(),
                    normalized,
                )
                result[app_id] = normalized
        return result

    async def localized_details(
        self, app_id: int, language: str = "english", country: str = "US"
    ) -> dict:
        details = await self._store_browse_items(
            [app_id], language=language, country=country
        )
        data = details.get(app_id)
        if not data:
            raise SteamError(f"Steam oyunu bulunamadı: {app_id}")
        return data

    async def _details(self, app_id: int) -> dict:
        data = await self.localized_details(app_id)
        if data.get("type") != "game":
            raise SteamError(f"Steam içeriği oyun değil: {app_id}")
        if (data.get("release_date") or {}).get("coming_soon"):
            raise SteamError(f"Steam oyunu henüz yayınlanmadı: {app_id}")
        return data

    @staticmethod
    def _media_from_details(data: dict, app_id: int) -> Media:
        raw_date = (data.get("release_date") or {}).get("date", "")
        year = release_year(raw_date)
        return Media(
            source="steam",
            external_id=str(app_id),
            category="game",
            title=data.get("name", ""),
            release_date=str(year) if year else "",
            original_title=data.get("name", ""),
            image_url=data.get("header_image", ""),
        )

    async def _steamspy_index(self) -> list[dict]:
        global _STEAMSPY_INDEX_CACHE
        if (
            _STEAMSPY_INDEX_CACHE is not None
            and time.monotonic() - _STEAMSPY_INDEX_CACHE[0] < 21600
        ):
            return _STEAMSPY_INDEX_CACHE[1]
        response = await self._get_with_retry(
            "https://steamspy.com/api.php",
            params={"request": "all"},
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=20.0,
        )
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, dict):
            raise SteamError("Steam arama indeksi beklenmeyen yanıt döndürdü.")
        rows = [
            row
            for row in payload.values()
            if isinstance(row, dict) and row.get("appid") and row.get("name")
        ]
        rows.sort(
            key=lambda row: (
                int(row.get("positive") or 0),
                int(row.get("ccu") or 0),
            ),
            reverse=True,
        )
        _STEAMSPY_INDEX_CACHE = (time.monotonic(), rows)
        return rows

    @staticmethod
    def _index_match_score(row: dict, query: str) -> int:
        title = str(row.get("name") or "").casefold()
        company = " ".join(
            (
                str(row.get("developer") or ""),
                str(row.get("publisher") or ""),
            )
        ).casefold()
        if title == query:
            return 4
        if title.startswith(query):
            return 3
        if query in title:
            return 2
        if query in company:
            return 1
        return 0

    async def search_games(
        self, query: str, limit: int = 10, max_candidates: int | None = None
    ) -> list[Media]:
        cache_key = (query.strip().casefold(), limit, max_candidates)
        cached = _SEARCH_CACHE.get(cache_key)
        if cached is not None and time.monotonic() - cached[0] < 300:
            return list(cached[1])
        index = await self._steamspy_index()
        needle = query.strip().casefold()
        matches = [
            (self._index_match_score(row, needle), row)
            for row in index
            if self._index_match_score(row, needle)
        ]
        matches.sort(
            key=lambda pair: (
                pair[0],
                int(pair[1].get("positive") or 0),
                int(pair[1].get("ccu") or 0),
            ),
            reverse=True,
        )
        candidate_limit = max_candidates or max(limit * 3, 24)
        candidates = [row for _, row in matches[:candidate_limit]]
        app_ids = [int(row["appid"]) for row in candidates]
        try:
            details = await self._store_browse_items(app_ids)
        except (SteamError, httpx.HTTPError):
            details = {}

        results: list[Media] = []
        for row in candidates:
            app_id = int(row["appid"])
            data = details.get(app_id)
            if data is not None:
                if data.get("type") != "game":
                    continue
                media = self._media_from_details(data, app_id)
                if not is_released(media.release_date):
                    continue
            else:
                media = Media(
                    source="steam",
                    external_id=str(app_id),
                    category="game",
                    title=str(row.get("name") or ""),
                    original_title=str(row.get("name") or ""),
                    image_url=(
                        "https://shared.akamai.steamstatic.com/store_item_assets/"
                        f"steam/apps/{app_id}/header.jpg"
                    ),
                    vote_count=int(row.get("positive") or 0),
                    popularity=float(row.get("ccu") or 0),
                )
            results.append(media)
            if len(results) >= limit:
                break
        _SEARCH_CACHE[cache_key] = (time.monotonic(), results)
        return results

    async def suggest_games(self, query: str, limit: int = 6) -> list[Media]:
        """Fast local title/company autocomplete without per-result details."""
        cache_key = (query.strip().casefold(), limit)
        cached = _SUGGEST_CACHE.get(cache_key)
        if cached is not None and time.monotonic() - cached[0] < 300:
            return list(cached[1])
        index = await self._steamspy_index()
        needle = query.strip().casefold()
        matches = [
            (self._index_match_score(row, needle), row)
            for row in index
            if self._index_match_score(row, needle)
        ]
        matches.sort(
            key=lambda pair: (
                pair[0],
                int(pair[1].get("positive") or 0),
                int(pair[1].get("ccu") or 0),
            ),
            reverse=True,
        )
        games: list[Media] = []
        for _, row in matches:
            app_id = str(row.get("appid") or "")
            title = str(row.get("name") or "").strip()
            if not app_id.isdigit() or not title:
                continue
            games.append(
                Media(
                    source="steam",
                    external_id=app_id,
                    category="game",
                    title=title,
                    original_title=title,
                    image_url=(
                        "https://shared.akamai.steamstatic.com/store_item_assets/"
                        f"steam/apps/{app_id}/header.jpg"
                    ),
                    vote_count=int(row.get("positive") or 0),
                    popularity=float(row.get("ccu") or 0),
                )
            )
            if len(games) >= limit:
                break
        _SUGGEST_CACHE[cache_key] = (time.monotonic(), games)
        return games

    async def _top_list(self, request_name: str) -> list[dict]:
        cached = _TOP_LIST_CACHE.get(request_name)
        if cached is not None and time.monotonic() - cached[0] < 600:
            return cached[1]
        response = await self._get_with_retry(
            "https://steamspy.com/api.php",
            params={"request": request_name},
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=20.0,
        )
        response.raise_for_status()
        try:
            payload = response.json()
        except ValueError as exc:
            raise SteamError("Steam popüler oyun listesi geçersiz JSON döndürdü.") from exc
        if not isinstance(payload, dict):
            raise SteamError("Steam popüler oyun listesi beklenmeyen yanıt döndürdü.")
        items = [
            item for item in payload.values()
            if isinstance(item, dict) and item.get("appid") and item.get("name")
        ]
        items.sort(
            key=lambda item: int(item.get("ccu") or 0)
            if request_name == "top100in2weeks"
            else int(item.get("positive") or 0),
            reverse=True,
        )
        _TOP_LIST_CACHE[request_name] = (time.monotonic(), items)
        return items

    async def catalog_page(self, page: int, limit: int = 30) -> list[Media]:
        if page < 6:
            request_name = "top100in2weeks" if page < 3 else "top100forever"
            items = await self._top_list(request_name)
            start = (page % 3) * limit
            games: list[Media] = []
            for item in items[start : start + limit]:
                title = str(item.get("name") or "").strip()
                if any(token in title.casefold() for token in self.NON_GAME_TITLE_TOKENS):
                    continue
                app_id = str(item.get("appid") or "")
                if not app_id.isdigit():
                    continue
                games.append(
                    Media(
                        source="steam",
                        external_id=app_id,
                        category="game",
                        title=title,
                        original_title=title,
                        image_url=(
                            "https://shared.akamai.steamstatic.com/store_item_assets/"
                            f"steam/apps/{app_id}/header.jpg"
                        ),
                    )
                )
            return games[:limit]

        response = await self.http.get(
            "https://www.cheapshark.com/api/1.0/deals",
            params={
                "storeID": 1,
                "pageSize": limit,
                "pageNumber": page - 6,
                "onSale": 1,
            },
            headers={"User-Agent": "MediaPulse/0.1"},
        )
        response.raise_for_status()
        try:
            payload = response.json()
        except ValueError as exc:
            raise SteamError("Oyun katalog kaynağı geçerli JSON döndürmedi.") from exc
        if not isinstance(payload, list):
            raise SteamError("Oyun katalog kaynağı beklenmeyen yanıt döndürdü.")

        games: list[Media] = []
        payload.sort(
            key=lambda item: int(item.get("steamRatingCount") or 0), reverse=True
        )
        now = datetime.now(tz=timezone.utc)
        for item in payload:
            app_id = str(item.get("steamAppID") or "")
            title = str(item.get("title") or "").strip()
            if not app_id.isdigit() or not title:
                continue
            if any(token in title.casefold() for token in self.NON_GAME_TITLE_TOKENS):
                continue
            try:
                released = datetime.fromtimestamp(
                    int(item.get("releaseDate") or 0), tz=timezone.utc
                )
            except (TypeError, ValueError, OSError):
                continue
            if released > now:
                continue
            games.append(
                Media(
                    source="steam",
                    external_id=app_id,
                    category="game",
                    title=title,
                    release_date=released.date().isoformat(),
                    original_title=title,
                    image_url=(
                        "https://shared.akamai.steamstatic.com/store_item_assets/"
                        f"steam/apps/{app_id}/header.jpg"
                    ),
                )
            )
            if len(games) >= limit:
                break
        return games

    async def featured_games(self, limit: int = 18) -> list[Media]:
        rows = await self._top_list("top100in2weeks")
        games: list[Media] = []
        for row in rows:
            app_id = str(row.get("appid") or "")
            title = str(row.get("name") or "").strip()
            if (
                not app_id.isdigit()
                or not title
                or any(token in title.casefold() for token in self.NON_GAME_TITLE_TOKENS)
            ):
                continue
            games.append(
                Media(
                    source="steam",
                    external_id=app_id,
                    category="game",
                    title=title,
                    original_title=title,
                    image_url=(
                        "https://shared.akamai.steamstatic.com/store_item_assets/"
                        f"steam/apps/{app_id}/header.jpg"
                    ),
                    popularity=float(row.get("ccu") or 0),
                    vote_count=int(row.get("positive") or 0),
                )
            )
            if len(games) >= limit:
                break
        return games

    async def get_game(self, app_id: int) -> Media:
        data = await self._details(app_id)
        if data.get("type") != "game":
            raise SteamError(f"Steam içeriği oyun değil: {app_id}")
        media = self._media_from_details(data, app_id)
        if not is_released(media.release_date):
            raise SteamError(f"Steam oyunu henüz yayınlanmadı: {app_id}")
        return media

    async def facts(
        self,
        app_id: int,
        language: str = "english",
        country: str = "US",
    ) -> MediaFacts:
        data = await self.localized_details(
            app_id, language=language, country=country
        )
        genres = [
            str(item.get("description"))
            for item in data.get("genres", [])
            if item.get("description")
        ]
        ratings = data.get("ratings") or {}
        age_rating = ""
        age_reasons: list[str] = []
        for key in ("pegi", "esrb", "usk", "oflc", "dejus"):
            rating = ratings.get(key) or {}
            if not rating.get("rating"):
                continue
            label = str(rating["rating"]).upper()
            age_rating = f"{key.upper()} {label}"
            for descriptor in re.split(r"[\r\n]+", str(rating.get("descriptors") or "")):
                descriptor = descriptor.strip()
                if descriptor and descriptor not in age_reasons:
                    age_reasons.append(descriptor)
            break
        if not age_rating and data.get("required_age"):
            age_rating = f"{data['required_age']}+"
        notes = (data.get("content_descriptors") or {}).get("notes") or ""
        for note in re.split(r"[\r\n]+", str(notes)):
            note = note.strip()
            if note and note not in age_reasons:
                age_reasons.append(note)
        age_rating = normalize_age_rating(age_rating)
        if age_rating and not age_reasons:
            fallback = age_reason_fallback(age_rating, language=language)
            if fallback:
                age_reasons.append(fallback)
        return MediaFacts(
            genres=genres,
            age_rating=age_rating,
            age_reasons=age_reasons[:8],
            streaming_services=["Steam"],
        )

    async def reviews(self, app_id: int, limit: int = 30) -> list[Comment]:
        payload = {
            "appid": app_id,
            "languages": ["all"],
            "num_per_page": min(max(limit, 1), 100),
            "filter": 0,
            "review_type": 0,
            "purchase_type": 1,
            "day_range": 0,
        }
        response = await self.http.get(
            f"{self.WEB_API_URL}/IUserReviewsService/GetAppReviews/v1/",
            params={"input_json": json.dumps(payload)},
        )
        if response.status_code == 429:
            raise SteamError("Steam yorum API'si rate limit verdi.")
        response.raise_for_status()
        reviews = response.json().get("response", {}).get("reviews", [])
        comments: list[Comment] = []
        for item in reviews[:limit]:
            text = clean_text(item.get("review", ""))
            author = item.get("author") or {}
            steam_id = str(author.get("steamid") or "")
            if not text or not steam_id:
                continue
            created = item.get("timestamp_created")
            created_at = (
                datetime.fromtimestamp(int(created), tz=timezone.utc).isoformat()
                if created
                else ""
            )
            comments.append(
                Comment(
                    source="steam",
                    text=text,
                    url=(
                        f"https://steamcommunity.com/profiles/{steam_id}"
                        f"/recommended/{app_id}/"
                    ),
                    author=steam_id,
                    created_at=created_at,
                    likes=int(item.get("votes_up") or 0),
                )
            )
        return comments
