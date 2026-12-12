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


class SteamClient:
    STORE_URL = "https://store.steampowered.com"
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

    async def _details(self, app_id: int) -> dict:
        response = await self.http.get(
            f"{self.STORE_URL}/api/appdetails",
            params={"appids": str(app_id), "l": "en"},
        )
        if response.status_code == 404:
            raise SteamError(f"Steam oyunu bulunamadı: {app_id}")
        response.raise_for_status()
        payload = response.json().get(str(app_id), {})
        if not payload.get("success") or not payload.get("data"):
            raise SteamError(f"Steam oyunu bulunamadı: {app_id}")
        data = payload["data"]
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

    async def _game_from_candidate(self, item: dict) -> Media | None:
        app_id = item.get("id")
        title = str(item.get("name") or "").casefold()
        if not app_id or any(token in title for token in self.NON_GAME_TITLE_TOKENS):
            return None
        try:
            data = await self._details(int(app_id))
        except (SteamError, httpx.HTTPError):
            return None
        if data.get("type") != "game":
            return None
        media = self._media_from_details(data, int(app_id))
        if not is_released(media.release_date):
            return None
        if not media.image_url:
            media = Media(
                source=media.source,
                external_id=media.external_id,
                category=media.category,
                title=item.get("name") or media.title,
                release_date=media.release_date,
                original_title=media.original_title,
                image_url=(
                    item.get("header_image")
                    or item.get("large_capsule_image")
                    or item.get("small_capsule_image")
                    or ""
                ),
            )
        return media

    async def search_games(
        self, query: str, limit: int = 10, max_candidates: int | None = None
    ) -> list[Media]:
        response = await self.http.get(
            f"{self.STORE_URL}/api/storesearch/",
            params={"term": query, "cc": "us", "l": "en"},
        )
        response.raise_for_status()
        candidates = [
            item
            for item in response.json().get("items", [])
            if item.get("type") in {None, "app"} and item.get("id")
        ][: (max_candidates or max(limit * 2, 10))]
        games = await asyncio.gather(
            *(self._game_from_candidate(item) for item in candidates[: max(limit + 20, 30)])
        )
        return [game for game in games if game is not None][:limit]

    async def _top_list(self, request_name: str) -> list[dict]:
        cached = _TOP_LIST_CACHE.get(request_name)
        if cached is not None and time.monotonic() - cached[0] < 600:
            return cached[1]
        response = await self.http.get(
            "https://steamspy.com/api.php",
            params={"request": request_name},
            headers={"User-Agent": "Mozilla/5.0"},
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
        response = await self.http.get(
            f"{self.STORE_URL}/api/featuredcategories",
            params={"cc": "us", "l": "en"},
        )
        response.raise_for_status()
        data = response.json()
        candidates: list[dict] = []
        seen: set[str] = set()
        for section in ("specials", "top_sellers", "new_releases", "coming_soon"):
            for item in data.get(section, {}).get("items", []):
                app_id = item.get("id")
                if not app_id or str(app_id) in seen:
                    continue
                seen.add(str(app_id))
                candidates.append(item)
        games = await asyncio.gather(
            *(self._game_from_candidate(item) for item in candidates[: max(limit + 20, 30)])
        )
        return [game for game in games if game is not None][:limit]

    async def get_game(self, app_id: int) -> Media:
        data = await self._details(app_id)
        if data.get("type") != "game":
            raise SteamError(f"Steam içeriği oyun değil: {app_id}")
        media = self._media_from_details(data, app_id)
        if not is_released(media.release_date):
            raise SteamError(f"Steam oyunu henüz yayınlanmadı: {app_id}")
        return media

    async def facts(self, app_id: int) -> MediaFacts:
        data = await self._details(app_id)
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
            fallback = age_reason_fallback(age_rating)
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
