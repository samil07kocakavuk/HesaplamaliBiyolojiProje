from __future__ import annotations

import asyncio
import hashlib
import logging
import time
from datetime import date
from typing import Any

import httpx
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .api import MediaSearchItem, SupportedLanguage
from .auth import get_current_user
from .db import User, UserHistoryEntry, UserMediaEntry
from .dependencies import get_session, get_steam_client, get_tmdb_client
from .discovery import (
    TMDB_LOCALES,
    Shelf,
    _steam_genre_list,
    _steam_rows_to_media,
    _to_search_item,
)
from .integrations.steam import SteamClient, SteamError
from .integrations.tmdb import TMDBClient, TMDBError
from .models import Category, Media, is_released

logger = logging.getLogger("mediapulse.personalization")

router = APIRouter(prefix="/api/profile", tags=["profile"])

EPISODE_CACHE_TTL_SECONDS = 1800  # 30 minutes
REC_CACHE_TTL_SECONDS = 600  # 10 minutes

_tv_episode_cache: dict[tuple[str, str], tuple[float, dict[str, Any]]] = {}
_rec_cache: dict[str, tuple[float, list[Shelf]]] = {}


PERSONAL_SHELF_I18N: dict[str, dict[str, tuple[str, str]]] = {
    "for_you": {
        "tr": (
            "Sana Özel: Beğenebileceklerin",
            "Favorilerin ve incelediğin yapımlara göre seçildi",
        ),
        "en": (
            "Recommended For You",
            "Curated from your favorites and analyzed titles",
        ),
        "zh": ("为你推荐", "根据你的收藏与浏览记录精选"),
        "hi": ("आपके लिए अनुशंसित", "आपकी पसंदीदा सूचियों और देखे गए शीर्षकों पर आधारित"),
        "es": (
            "Recomendado Para Ti",
            "Seleccionado según tus favoritos y títulos analizados",
        ),
        "ar": ("موصى به لك", "مختارات بناءً على مفضلاتك والعناوين التي استعرضتها"),
    },
    "because_you_liked": {
        "tr": ("Favorilerine Benzer Yapımlar", "«{title}» favorine göre öneriler"),
        "en": ("More Like Your Favorites", "Inspired by your favorite «{title}»"),
        "zh": ("相似佳作推荐", "因为你收藏了《{title}》"),
        "hi": ("आपकी पसंद के समान", "आपकी पसंदीदा «{title}» से प्रेरित"),
        "es": ("Similares a Tus Favoritos", "Inspirado en tu favorito «{title}»"),
        "ar": ("أعمال مشابهة لمفضلاتك", "مستوحى من مفضلتك «{title}»"),
    },
    "from_searches": {
        "tr": (
            "Son Aramalarına Göre İlgini Çekebilecekler",
            "Son aramaların: {queries}",
        ),
        "en": (
            "Based on Your Recent Searches",
            "From your recent searches: {queries}",
        ),
        "zh": ("基于你的近期搜索", "近期搜索：{queries}"),
        "hi": ("आपकी हालिया खोजों के आधार पर", "हालिया खोजें: {queries}"),
        "es": (
            "Basado en Tus Búsquedas Recientes",
            "Búsquedas recientes: {queries}",
        ),
        "ar": ("بناءً على عمليات بحثك الأخيرة", "عمليات البحث الأخيرة: {queries}"),
    },
}


class EpisodeInfo(BaseModel):
    season_number: int = 0
    episode_number: int = 0
    name: str = ""
    air_date: str = ""
    overview: str = ""
    still_url: str = ""


class SeriesEpisodeAlert(BaseModel):
    external_id: str
    series_title: str
    poster_url: str = ""
    is_favorite: bool = True
    list_status: str = "none"
    alert_kind: str  # "recent" | "upcoming"
    days_delta: int
    is_badge_worthy: bool = False
    episode: EpisodeInfo


class TrackedSeriesStatus(BaseModel):
    external_id: str
    series_title: str
    poster_url: str = ""
    status: str = ""
    in_production: bool = False
    number_of_seasons: int | None = None
    is_favorite: bool = True
    list_status: str = "none"
    has_new_alert: bool = False
    last_episode: EpisodeInfo | None = None
    next_episode: EpisodeInfo | None = None


class EpisodesTrackerResponse(BaseModel):
    badge_count: int = 0
    recent_episodes: list[SeriesEpisodeAlert] = Field(default_factory=list)
    upcoming_episodes: list[SeriesEpisodeAlert] = Field(default_factory=list)
    tracked_series: list[TrackedSeriesStatus] = Field(default_factory=list)


class ProfileRecommendationsResponse(BaseModel):
    has_signals: bool = False
    seed_count: int = 0
    shelves: list[Shelf] = Field(default_factory=list)


def _parse_iso_date(raw: str) -> date | None:
    text = (raw or "").strip()
    if len(text) < 10:
        return None
    try:
        return date.fromisoformat(text[:10])
    except ValueError:
        return None


def _parse_episode(payload: Any, image_base: str) -> EpisodeInfo | None:
    if not isinstance(payload, dict):
        return None
    air_date = str(payload.get("air_date") or "").strip()
    ep_num = int(payload.get("episode_number") or 0)
    season_num = int(payload.get("season_number") or 0)
    name = str(payload.get("name") or "").strip()
    if not air_date and not name and ep_num == 0:
        return None
    still_path = str(payload.get("still_path") or "").strip()
    return EpisodeInfo(
        season_number=season_num,
        episode_number=ep_num,
        name=name,
        air_date=air_date,
        overview=str(payload.get("overview") or "").strip()[:400],
        still_url=f"{image_base}{still_path}" if still_path else "",
    )


async def _fetch_tv_detail(
    tmdb: TMDBClient,
    external_id: str,
    language: SupportedLanguage,
) -> dict[str, Any] | None:
    if not external_id.isdigit():
        return None
    cache_key = (external_id, language)
    now = time.monotonic()
    cached = _tv_episode_cache.get(cache_key)
    if cached is not None and now - cached[0] < EPISODE_CACHE_TTL_SECONDS:
        return cached[1]

    try:
        params: dict[str, Any] = {"language": TMDB_LOCALES.get(language, "en-US")}
        params.update(tmdb._params())
        resp = await tmdb.http.get(
            f"{tmdb.BASE_URL}/tv/{external_id}",
            params=params,
            headers=tmdb._headers(),
        )
        if resp.status_code != 200:
            return None
        data = resp.json()
        if not isinstance(data, dict):
            return None
        _tv_episode_cache[cache_key] = (now, data)
        return data
    except (TMDBError, httpx.HTTPError) as exc:
        logger.warning("Dizi bölüm detayı alınamadı (%s): %s", external_id, exc)
        return None


@router.get("/episodes", response_model=EpisodesTrackerResponse)
async def tracked_series_episodes(
    language: SupportedLanguage = Query(default="tr"),
    recent_days: int = Query(default=14, ge=1, le=60),
    upcoming_days: int = Query(default=45, ge=1, le=180),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    tmdb: TMDBClient = Depends(get_tmdb_client),
) -> EpisodesTrackerResponse:
    rows = list(
        await session.scalars(
            select(UserMediaEntry)
            .where(
                UserMediaEntry.user_id == user.id,
                UserMediaEntry.category == "series",
            )
            .order_by(UserMediaEntry.updated_at.desc())
            .limit(15)
        )
    )
    tracked_rows = [
        row
        for row in rows
        if row.is_favorite or row.list_status in {"watchlist", "completed"}
    ]
    if not tracked_rows:
        return EpisodesTrackerResponse()

    details = await asyncio.gather(
        *(_fetch_tv_detail(tmdb, row.external_id, language) for row in tracked_rows)
    )

    today = date.today()
    recent_alerts: list[SeriesEpisodeAlert] = []
    upcoming_alerts: list[SeriesEpisodeAlert] = []
    tracked_statuses: list[TrackedSeriesStatus] = []
    badge_series_ids: set[str] = set()

    for row, detail in zip(tracked_rows, details, strict=True):
        if detail is None:
            tracked_statuses.append(
                TrackedSeriesStatus(
                    external_id=row.external_id,
                    series_title=row.title,
                    poster_url=row.image_url or "",
                    is_favorite=bool(row.is_favorite),
                    list_status=row.list_status or "none",
                )
            )
            continue

        poster_path = str(detail.get("poster_path") or "").strip()
        poster_url = (
            f"{tmdb.IMAGE_BASE}{poster_path}"
            if poster_path
            else (row.image_url or "")
        )
        title = str(detail.get("name") or row.title).strip() or row.title
        last_ep = _parse_episode(detail.get("last_episode_to_air"), tmdb.IMAGE_BASE)
        next_ep = _parse_episode(detail.get("next_episode_to_air"), tmdb.IMAGE_BASE)

        has_alert = False
        if last_ep and last_ep.air_date:
            last_dt = _parse_iso_date(last_ep.air_date)
            if last_dt is not None:
                delta = (last_dt - today).days
                if -recent_days <= delta <= 0:
                    badge_ok = delta >= -7
                    if badge_ok:
                        badge_series_ids.add(row.external_id)
                        has_alert = True
                    recent_alerts.append(
                        SeriesEpisodeAlert(
                            external_id=row.external_id,
                            series_title=title,
                            poster_url=poster_url,
                            is_favorite=bool(row.is_favorite),
                            list_status=row.list_status or "none",
                            alert_kind="recent",
                            days_delta=delta,
                            is_badge_worthy=badge_ok,
                            episode=last_ep,
                        )
                    )

        if next_ep and next_ep.air_date:
            next_dt = _parse_iso_date(next_ep.air_date)
            if next_dt is not None:
                delta = (next_dt - today).days
                if 0 <= delta <= upcoming_days:
                    # Avoid duplicating same-day episode in both recent and upcoming
                    same_as_last = (
                        last_ep is not None
                        and last_ep.season_number == next_ep.season_number
                        and last_ep.episode_number == next_ep.episode_number
                        and delta == 0
                    )
                    if not same_as_last:
                        badge_ok = delta <= 7
                        if badge_ok:
                            badge_series_ids.add(row.external_id)
                            has_alert = True
                        upcoming_alerts.append(
                            SeriesEpisodeAlert(
                                external_id=row.external_id,
                                series_title=title,
                                poster_url=poster_url,
                                is_favorite=bool(row.is_favorite),
                                list_status=row.list_status or "none",
                                alert_kind="upcoming",
                                days_delta=delta,
                                is_badge_worthy=badge_ok,
                                episode=next_ep,
                            )
                        )

        seasons_raw = detail.get("number_of_seasons")
        tracked_statuses.append(
            TrackedSeriesStatus(
                external_id=row.external_id,
                series_title=title,
                poster_url=poster_url,
                status=str(detail.get("status") or ""),
                in_production=bool(detail.get("in_production")),
                number_of_seasons=(
                    int(seasons_raw) if isinstance(seasons_raw, int) else None
                ),
                is_favorite=bool(row.is_favorite),
                list_status=row.list_status or "none",
                has_new_alert=has_alert,
                last_episode=last_ep,
                next_episode=next_ep,
            )
        )

    recent_alerts.sort(key=lambda item: item.days_delta, reverse=True)
    upcoming_alerts.sort(key=lambda item: item.days_delta)
    tracked_statuses.sort(key=lambda item: (not item.has_new_alert, item.series_title))

    return EpisodesTrackerResponse(
        badge_count=len(badge_series_ids),
        recent_episodes=recent_alerts,
        upcoming_episodes=upcoming_alerts,
        tracked_series=tracked_statuses,
    )


async def _tmdb_localized_related(
    tmdb: TMDBClient,
    category: Category,
    external_id: str,
    language: SupportedLanguage,
    kind: str = "recommendations",
    limit: int = 10,
) -> list[Media]:
    if category not in {"movie", "series"} or not external_id.isdigit():
        return []
    endpoint = "tv" if category == "series" else "movie"
    try:
        params: dict[str, Any] = {
            "language": TMDB_LOCALES.get(language, "en-US"),
            "page": 1,
        }
        params.update(tmdb._params())
        resp = await tmdb.http.get(
            f"{tmdb.BASE_URL}/{endpoint}/{external_id}/{kind}",
            params=params,
            headers=tmdb._headers(),
        )
        if resp.status_code != 200:
            return []
        items: list[Media] = []
        for raw in resp.json().get("results", []):
            rel = raw.get("release_date") or raw.get("first_air_date") or ""
            if not is_released(rel):
                continue
            items.append(tmdb._media_from_payload(raw, category))
            if len(items) >= limit:
                break
        return items
    except (TMDBError, httpx.HTTPError):
        return []


async def _tmdb_localized_search(
    tmdb: TMDBClient,
    category: Category,
    query: str,
    language: SupportedLanguage,
    limit: int = 8,
) -> list[Media]:
    if category not in {"movie", "series"} or not query.strip():
        return []
    endpoint = "tv" if category == "series" else "movie"
    try:
        params: dict[str, Any] = {
            "query": query.strip(),
            "language": TMDB_LOCALES.get(language, "en-US"),
            "include_adult": "false",
        }
        params.update(tmdb._params())
        resp = await tmdb.http.get(
            f"{tmdb.BASE_URL}/search/{endpoint}",
            params=params,
            headers=tmdb._headers(),
        )
        if resp.status_code != 200:
            return []
        out = [
            tmdb._media_from_payload(raw, category)
            for raw in resp.json().get("results", [])
            if is_released(raw.get("release_date") or raw.get("first_air_date") or "")
        ]
        out.sort(key=lambda m: (m.vote_count, m.popularity), reverse=True)
        return out[:limit]
    except (TMDBError, httpx.HTTPError):
        return []


async def _steam_related_games(
    steam: SteamClient,
    seed_id: str,
    seed_title: str,
    limit: int = 10,
) -> list[Media]:
    if not seed_id.isdigit():
        return []
    genres: list[str] = []
    developers: list[str] = []
    try:
        details = await steam.localized_details(int(seed_id))
        developers = [
            str(d).strip() for d in (details.get("developers") or []) if str(d).strip()
        ]
        genres = [
            str(item.get("description")).strip()
            for item in (details.get("genres") or [])
            if isinstance(item, dict) and item.get("description")
        ]
    except (SteamError, httpx.HTTPError):
        pass

    if not genres:
        try:
            spy_resp = await steam.http.get(
                "https://steamspy.com/api.php",
                params={"request": "appdetails", "appid": seed_id},
                headers={"User-Agent": "Mozilla/5.0"},
                timeout=10.0,
            )
            if spy_resp.status_code == 200:
                spy_data = spy_resp.json()
                if isinstance(spy_data, dict):
                    raw_genre = str(spy_data.get("genre") or "")
                    genres.extend(
                        [g.strip() for g in raw_genre.split(",") if g.strip()]
                    )
                    tags = spy_data.get("tags")
                    if isinstance(tags, dict):
                        for tag_name in list(tags.keys())[:3]:
                            if tag_name and tag_name not in genres:
                                genres.append(str(tag_name))
        except httpx.HTTPError:
            pass

    collected: list[Media] = []
    seen: set[str] = {seed_id}

    # 1. Studio / Developer affinity (e.g., FromSoftware, Larian, Supergiant)
    for dev in developers[:1]:
        try:
            for item in await steam.search_games(dev, limit=min(4, limit)):
                if item.external_id not in seen:
                    seen.add(item.external_id)
                    collected.append(item)
                    if len(collected) >= limit:
                        return collected
        except (SteamError, httpx.HTTPError):
            continue

    # 2. Genre / Tag affinity via SteamSpy
    for genre_name in genres[:2]:
        try:
            rows = await _steam_genre_list(steam, genre_name)
            for item in _steam_rows_to_media(steam, rows, limit=limit + 4):
                if item.external_id not in seen:
                    seen.add(item.external_id)
                    collected.append(item)
                    if len(collected) >= limit:
                        return collected
        except (SteamError, httpx.HTTPError):
            continue

    # 3. Title franchise keyword fallback
    if len(collected) < limit and seed_title.strip():
        keyword = seed_title.strip().split(":")[0].split("-")[0].strip()[:40]
        if keyword:
            try:
                for item in await steam.search_games(keyword, limit=limit):
                    if item.external_id not in seen:
                        seen.add(item.external_id)
                        collected.append(item)
                        if len(collected) >= limit:
                            break
            except (SteamError, httpx.HTTPError):
                pass
    return collected


def _shelf_copy(shelf_key: str, language: SupportedLanguage) -> tuple[str, str]:
    lang_map = PERSONAL_SHELF_I18N.get(shelf_key, {})
    return lang_map.get(language) or lang_map.get("en") or ("For You", "")


@router.get("/recommendations", response_model=ProfileRecommendationsResponse)
async def personalized_recommendations(
    category: Category | None = Query(default=None),
    language: SupportedLanguage = Query(default="tr"),
    limit_per_shelf: int = Query(default=12, ge=4, le=24),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    tmdb: TMDBClient = Depends(get_tmdb_client),
    steam: SteamClient = Depends(get_steam_client),
) -> ProfileRecommendationsResponse:
    lib_stmt = select(UserMediaEntry).where(UserMediaEntry.user_id == user.id)
    hist_stmt = select(UserHistoryEntry).where(UserHistoryEntry.user_id == user.id)
    if category is not None:
        lib_stmt = lib_stmt.where(UserMediaEntry.category == category)
        hist_stmt = hist_stmt.where(UserHistoryEntry.category == category)

    library_rows = list(
        await session.scalars(lib_stmt.order_by(UserMediaEntry.updated_at.desc()).limit(30))
    )
    history_rows = list(
        await session.scalars(
            hist_stmt.order_by(UserHistoryEntry.created_at.desc()).limit(30)
        )
    )

    if not library_rows and not history_rows:
        return ProfileRecommendationsResponse(has_signals=False, seed_count=0, shelves=[])

    # Build reactive cache key incorporating the user's latest library & history state
    sig_parts = [
        f"L:{r.category}:{r.external_id}:{int(r.is_favorite)}:{r.list_status}"
        for r in library_rows[:12]
    ] + [
        f"H:{h.event_type}:{h.category}:{h.external_id or h.query_text}"
        for h in history_rows[:12]
    ]
    sig_hash = hashlib.sha256("|".join(sig_parts).encode("utf-8")).hexdigest()[:16]
    cache_key = f"{user.id}:{category or 'all'}:{language}:{limit_per_shelf}:{sig_hash}"

    now = time.monotonic()
    cached = _rec_cache.get(cache_key)
    seed_total = len(library_rows) + len(history_rows)
    if cached is not None and now - cached[0] < REC_CACHE_TTL_SECONDS:
        return ProfileRecommendationsResponse(
            has_signals=True,
            seed_count=seed_total,
            shelves=cached[1],
        )

    excluded: set[tuple[str, str]] = {
        (row.category, row.external_id) for row in library_rows
    }

    # Collect positive media seeds (Favorites prioritized, then Watchlist/Completed, then Analyzed)
    media_seeds: list[tuple[Category, str, str, float]] = []
    seen_seeds: set[tuple[str, str]] = set()

    for row in library_rows:
        cat: Category = row.category  # type: ignore[assignment]
        key = (cat, row.external_id)
        if key in seen_seeds:
            continue
        seen_seeds.add(key)
        weight = 3.0 if row.is_favorite else 2.0
        media_seeds.append((cat, row.external_id, row.title, weight))

    for h in history_rows:
        if h.event_type != "analyze" or not h.external_id:
            continue
        cat = h.category  # type: ignore[assignment]
        key = (cat, h.external_id)
        if key in seen_seeds:
            continue
        seen_seeds.add(key)
        media_seeds.append((cat, h.external_id, h.title, 1.2))

    active_seeds = media_seeds[:5]
    shelves: list[Shelf] = []

    # 1. "Sana Özel: Beğenebileceklerin" (Multi-seed affinity shelf)
    if active_seeds:
        seed_tasks = [
            _steam_related_games(steam, ext_id, title, limit=limit_per_shelf)
            if cat == "game"
            else _tmdb_localized_related(
                tmdb, cat, ext_id, language, kind="recommendations", limit=limit_per_shelf
            )
            for cat, ext_id, title, _ in active_seeds
        ]
        seed_results = await asyncio.gather(*seed_tasks)

        scored: dict[tuple[str, str], tuple[float, Media]] = {}
        for (_, _, _, weight), items in zip(active_seeds, seed_results, strict=True):
            for rank, item in enumerate(items):
                m_key = (item.category, item.external_id)
                if m_key in excluded:
                    continue
                rank_score = weight * (1.0 / (1.0 + rank * 0.2))
                prev = scored.get(m_key)
                if prev is None:
                    scored[m_key] = (rank_score, item)
                else:
                    # Boost items recommended across multiple user favorites!
                    scored[m_key] = (prev[0] + rank_score + 0.8, prev[1])

        ranked_for_you = [
            item
            for _, item in sorted(
                scored.values(), key=lambda pair: pair[0], reverse=True
            )
        ][:limit_per_shelf]

        if ranked_for_you:
            title_txt, sub_txt = _shelf_copy("for_you", language)
            shelves.append(
                Shelf(
                    id="personal_for_you",
                    title=title_txt,
                    subtitle=sub_txt,
                    items=[_to_search_item(m) for m in ranked_for_you],
                )
            )

    # 2. "Favorilerine Benzer Yapımlar" (Spotlight anchored to top favorite)
    favorite_rows = [r for r in library_rows if r.is_favorite]
    if favorite_rows:
        anchor = favorite_rows[0]
        anchor_cat: Category = anchor.category  # type: ignore[assignment]
        if anchor_cat == "game":
            similar_items = await _steam_related_games(
                steam, anchor.external_id, anchor.title, limit=limit_per_shelf + 4
            )
        else:
            similar_items = await _tmdb_localized_related(
                tmdb,
                anchor_cat,
                anchor.external_id,
                language,
                kind="similar",
                limit=limit_per_shelf + 4,
            )
            if not similar_items:
                similar_items = await _tmdb_localized_related(
                    tmdb,
                    anchor_cat,
                    anchor.external_id,
                    language,
                    kind="recommendations",
                    limit=limit_per_shelf + 4,
                )

        for_you_keys = (
            {(i.category, i.external_id) for i in shelves[0].items}
            if shelves
            else set()
        )
        filtered_similar: list[MediaSearchItem] = []
        for item in similar_items:
            m_key = (item.category, item.external_id)
            if m_key in excluded:
                continue
            filtered_similar.append(_to_search_item(item))
            if len(filtered_similar) >= limit_per_shelf:
                break

        # Prioritize items not already shown in slot 1 of for_you when plenty exist
        unique_first = [
            i for i in filtered_similar if (i.category, i.external_id) not in for_you_keys
        ]
        overlap_rest = [
            i for i in filtered_similar if (i.category, i.external_id) in for_you_keys
        ]
        final_similar = (unique_first + overlap_rest)[:limit_per_shelf]

        if final_similar:
            title_txt, sub_tpl = _shelf_copy("because_you_liked", language)
            shelves.append(
                Shelf(
                    id="personal_because_you_liked",
                    title=title_txt,
                    subtitle=sub_tpl.format(title=anchor.title),
                    items=final_similar,
                )
            )

    # 3. "Son Aramalarına Göre İlgini Çekebilecekler" (Search history driven)
    search_rows = [
        h for h in history_rows if h.event_type == "search" and h.query_text.strip()
    ][:3]
    if search_rows:
        search_tasks = []
        query_labels: list[str] = []
        for h in search_rows:
            q_txt = h.query_text.strip()
            if q_txt.lower() not in {ql.lower() for ql in query_labels}:
                query_labels.append(q_txt)
            h_cat: Category = h.category  # type: ignore[assignment]
            if h_cat == "game":
                search_tasks.append(steam.search_games(q_txt, limit=8))
            else:
                search_tasks.append(
                    _tmdb_localized_search(tmdb, h_cat, q_txt, language, limit=8)
                )

        search_batches = await asyncio.gather(*search_tasks, return_exceptions=True)
        search_items: list[MediaSearchItem] = []
        seen_search: set[tuple[str, str]] = set(excluded)
        for batch in search_batches:
            if isinstance(batch, Exception):
                continue
            for item in batch:
                m_key = (item.category, item.external_id)
                if m_key in seen_search:
                    continue
                seen_search.add(m_key)
                search_items.append(_to_search_item(item))
                if len(search_items) >= limit_per_shelf:
                    break
            if len(search_items) >= limit_per_shelf:
                break

        if search_items:
            title_txt, sub_tpl = _shelf_copy("from_searches", language)
            joined_queries = ", ".join(f"“{q}”" for q in query_labels[:3])
            shelves.append(
                Shelf(
                    id="personal_from_searches",
                    title=title_txt,
                    subtitle=sub_tpl.format(queries=joined_queries),
                    items=search_items,
                )
            )

    _rec_cache[cache_key] = (now, shelves)
    return ProfileRecommendationsResponse(
        has_signals=True,
        seed_count=seed_total,
        shelves=shelves,
    )
