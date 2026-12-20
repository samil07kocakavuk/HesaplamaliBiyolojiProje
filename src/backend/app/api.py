from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from .analysis import Analysis, AnalysisError, SimilarMedia, summarize
from .auth import get_optional_user
from .config import Settings, get_settings
from .db import Analysis as AnalysisRow
from .db import AnalysisFeedback, UsageEvent, User
from .dependencies import (
    get_http_client,
    get_rate_limiter,
    get_session,
    get_steam_client,
    get_tmdb_client,
    get_trakt_client,
    get_youtube_client,
)
from .integrations.gemini_web import research_web
from .integrations.hltb import lookup_hltb
from .integrations.steam import SteamClient, SteamError
from .integrations.tmdb import TMDBClient, TMDBError
from .integrations.trakt import TraktClient
from .integrations.youtube import YouTubeClient
from .models import Category, Comment, Media, MediaSource, release_year
from .profile import record_analyze_history, record_search_history
from .services.aggregate import dedupe_comments
from .services.cache import (
    get_cached_analysis,
    get_media_item,
    get_or_create_media_item,
    record_usage,
    save_analysis,
)
from .services.limits import SlidingWindowLimiter

logger = logging.getLogger("mediapulse.catalog")

router = APIRouter(prefix="/api")
PROMPT_VERSION = "v9"


class MediaSearchItem(BaseModel):
    category: Category
    source: MediaSource
    external_id: str
    title: str
    release_date: str = ""
    image_url: str = ""


class CatalogPage(BaseModel):
    category: Category
    items: list[MediaSearchItem]
    next_offset: int
    has_more: bool


SupportedLanguage = Literal["tr", "en", "zh", "hi", "es", "ar"]

LANGUAGE_NAMES: dict[str, str] = {
    "tr": "Turkish",
    "en": "English",
    "zh": "Simplified Chinese",
    "hi": "Hindi",
    "es": "Spanish",
    "ar": "Arabic",
}

STEAM_LANGUAGE_NAMES: dict[str, str] = {
    "tr": "turkish",
    "en": "english",
    "zh": "schinese",
    "hi": "english",
    "es": "spanish",
    "ar": "arabic",
}

SIMILAR_GENRE_FALLBACK: dict[str, str] = {
    "tr": "Benzer tür",
    "en": "Similar genre",
    "zh": "相似类型",
    "hi": "समान शैली",
    "es": "Género similar",
    "ar": "نوع مشابه",
}


class AnalysisRequest(BaseModel):
    category: Category
    external_id: str = Field(min_length=1, max_length=32, pattern=r"^\d+$")
    language: SupportedLanguage = "tr"
    region: str = Field(default="TR", min_length=2, max_length=2)


CATALOG_TTL_SECONDS = 3600


@dataclass
class _CatalogState:
    items: list[Media] = field(default_factory=list)
    seen: set[str] = field(default_factory=set)
    next_tmdb_page: int = 1
    next_steam_page: int = 0
    exhausted: bool = False
    updated_at: float = 0.0
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)


_catalog_states: dict[Category, _CatalogState] = {}


class AnalysisResponse(BaseModel):
    analysis_id: UUID
    cached: bool
    latency_ms: int
    result: Analysis
    usage: dict = Field(default_factory=dict)


class AnalysisSummary(BaseModel):
    analysis_id: UUID
    title: str
    sentiment: str | None
    created_at: str


class AnalysisFeedbackRequest(BaseModel):
    analysis_id: UUID
    visitor_id: str = Field(min_length=8, max_length=64)
    vote: Literal["up", "down"]


class AnalysisFeedbackCount(BaseModel):
    up: int
    down: int


def _search_item(item: Media) -> MediaSearchItem:
    return MediaSearchItem(
        category=item.category,
        source=item.source,
        external_id=item.external_id,
        title=item.title,
        release_date=item.release_date,
        image_url=item.image_url,
    )


@router.get("/search", response_model=list[MediaSearchItem])
async def search_media(
    category: Category = Query(...),
    q: str = Query(min_length=1, max_length=120),
    year: int | None = Query(default=None, ge=1888, le=2100),
    tmdb: TMDBClient = Depends(get_tmdb_client),
    steam: SteamClient = Depends(get_steam_client),
    session: AsyncSession = Depends(get_session),
    user: User | None = Depends(get_optional_user),
) -> list[MediaSearchItem]:
    try:
        media = (
            await steam.search_games(q)
            if category == "game"
            else await tmdb.search(category, q, year)
        )
    except (TMDBError, SteamError, httpx.HTTPError) as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    if user is not None and user.history_enabled:
        try:
            await record_search_history(session, user, category, q)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Arama geçmişi kaydedilemedi: %s", exc)

    return [_search_item(item) for item in media]


@router.get("/catalog", response_model=CatalogPage)
async def catalog(
    category: Category = Query(...),
    offset: int = Query(default=0, ge=0, le=5000),
    limit: int = Query(default=30, ge=1, le=60),
    tmdb: TMDBClient = Depends(get_tmdb_client),
    steam: SteamClient = Depends(get_steam_client),
) -> CatalogPage:
    now = time.monotonic()
    state = _catalog_states.get(category)
    if state is None or now - state.updated_at >= CATALOG_TTL_SECONDS:
        state = _CatalogState(updated_at=now)
        _catalog_states[category] = state

    target = min(offset, 5000) + limit
    async with state.lock:
        empty_pages = 0
        if category in {"movie", "series"}:
            for _ in range(200):
                if len(state.items) >= target or state.exhausted:
                    break
                try:
                    page = await tmdb.popular_page(
                        category, state.next_tmdb_page
                    )
                except (TMDBError, httpx.HTTPError) as exc:
                    logger.warning("TMDB katalog sayfası alınamadı: %s", exc)
                    state.exhausted = True
                    break
                state.next_tmdb_page += 1
                if not page:
                    state.exhausted = True
                    break
                added = 0
                for item in page:
                    if item.external_id not in state.seen:
                        state.seen.add(item.external_id)
                        state.items.append(item)
                        added += 1
                empty_pages = empty_pages + 1 if added == 0 else 0
                if empty_pages >= 2 or state.next_tmdb_page > 500:
                    state.exhausted = True
        else:
            for _ in range(100):
                if len(state.items) >= target or state.exhausted:
                    break
                failed = False
                try:
                    page = await steam.catalog_page(state.next_steam_page)
                except (SteamError, httpx.HTTPError) as exc:
                    logger.warning("Oyun katalog sayfası alınamadı: %s", exc)
                    failed = True
                    page = []
                if not failed:
                    state.next_steam_page += 1
                if failed:
                    if not state.items:
                        try:
                            page = await steam.featured_games(limit)
                        except (SteamError, httpx.HTTPError):
                            page = []
                    if not page:
                        state.exhausted = True
                    break
                added = 0
                for item in page:
                    if item.external_id not in state.seen:
                        state.seen.add(item.external_id)
                        state.items.append(item)
                        added += 1
                empty_pages = empty_pages + 1 if added == 0 else 0
                if not page or empty_pages >= 2 or state.next_steam_page > 100:
                    state.exhausted = True
        state.updated_at = now

    items = state.items[offset:target]
    next_offset = offset + len(items)
    has_more = next_offset < len(state.items) or not state.exhausted
    return CatalogPage(
        category=category,
        items=[_search_item(item) for item in items],
        next_offset=next_offset,
        has_more=has_more,
    )



async def _collect_comments(
    tmdb: TMDBClient,
    trakt: TraktClient,
    steam: SteamClient,
    youtube: YouTubeClient,
    http: httpx.AsyncClient,
    settings: Settings,
    media: Media,
    limit: int,
) -> tuple[list[Comment], list[str]]:
    year = release_year(media.release_date)
    web_research = research_web(http, settings, media)
    if media.category == "game":
        calls = (
            steam.reviews(int(media.external_id), limit=limit),
            youtube.comments_for_title(
                media.title, year, category=media.category, per_source=limit
            ),
            web_research,
        )
    else:
        calls = (
            tmdb.reviews(media.category, int(media.external_id), limit=limit),
            trakt.comments_for_tmdb(
                int(media.external_id), media.category, limit=limit
            ),
            youtube.comments_for_title(
                media.title, year, category=media.category, per_source=limit
            ),
            web_research,
        )
    results = await asyncio.gather(*calls, return_exceptions=True)
    comments: list[Comment] = []
    errors: list[str] = []
    for result in results:
        if isinstance(result, Exception):
            errors.append(f"{type(result).__name__}: {result}")
        else:
            comments.extend(result)
    return comments, errors


async def _resolve_similar(
    tmdb: TMDBClient,
    steam: SteamClient,
    media: Media,
    analysis: Analysis,
    limit: int = 10,
    language: str = "tr",
) -> list[SimilarMedia]:
    liked = analysis.taste_guidance.if_you_liked[:limit]
    similar: list[SimilarMedia] = []
    seen = {media.external_id}

    def add(item: Media, reason: str) -> None:
        if item.external_id in seen or len(similar) >= limit:
            return
        seen.add(item.external_id)
        similar.append(
            SimilarMedia(
                category=item.category,
                source=item.source,
                external_id=item.external_id,
                title=item.title,
                release_date=item.release_date,
                image_url=item.image_url,
                reason=reason,
            )
        )

    if media.category == "game":
        async def resolve_game(title: str) -> Media | None:
            try:
                found = await steam.search_games(
                    title, limit=1, max_candidates=3
                )
            except (SteamError, httpx.HTTPError):
                return None
            return found[0] if found else None

        resolved = await asyncio.gather(
            *(resolve_game(item.title) for item in liked)
        )
        for suggestion, item in zip(liked, resolved, strict=True):
            if item is not None:
                add(item, suggestion.reason)
        return similar

    async def resolve_title(title: str) -> Media | None:
        try:
            found = await tmdb.search(media.category, title)
        except (TMDBError, httpx.HTTPError):
            return None
        return found[0] if found else None

    resolved = await asyncio.gather(*(resolve_title(item.title) for item in liked))
    for suggestion, item in zip(liked, resolved, strict=True):
        if item is not None:
            add(item, suggestion.reason)

    if len(similar) < limit:
        try:
            recommendations = await tmdb.recommendations(
                media.category, int(media.external_id), limit=limit * 2
            )
        except (TMDBError, httpx.HTTPError):
            recommendations = []
        fallback_reason = SIMILAR_GENRE_FALLBACK.get(language, "Similar genre")
        for item in recommendations:
            add(item, fallback_reason)
    return similar


async def _load_facts(
    tmdb: TMDBClient,
    steam: SteamClient,
    settings: Settings,
    media: Media,
    language: str = "tr",
    region: str = "TR",
):
    reg = (region or "TR").strip().upper() or "TR"
    if media.category == "game":
        facts = await steam.facts(
            int(media.external_id),
            language=STEAM_LANGUAGE_NAMES.get(language, "english"),
            country=reg,
        )
        if settings.hltb_enabled:
            values = await lookup_hltb(
                media.title, timeout=float(settings.hltb_timeout_seconds)
            )
            if values:
                facts.hltb_main_hours = values["main"]
                facts.hltb_extra_hours = values["extra"]
                facts.hltb_completionist_hours = values["completionist"]
        return facts
    return await tmdb.facts(
        media.category,
        int(media.external_id),
        region=reg,
        language=language,
    )


@router.post("/analyses", response_model=AnalysisResponse)
async def analyze(
    payload: AnalysisRequest,
    request: Request,
    session: AsyncSession = Depends(get_session),
    tmdb: TMDBClient = Depends(get_tmdb_client),
    trakt: TraktClient = Depends(get_trakt_client),
    steam: SteamClient = Depends(get_steam_client),
    youtube: YouTubeClient = Depends(get_youtube_client),
    http: httpx.AsyncClient = Depends(get_http_client),
    settings: Settings = Depends(get_settings),
    limiter: SlidingWindowLimiter = Depends(get_rate_limiter),
    user: User | None = Depends(get_optional_user),
) -> AnalysisResponse:
    forwarded = request.headers.get("x-forwarded-for", "")
    client_ip = forwarded.split(",")[0].strip() or (
        request.client.host if request.client else "unknown"
    )
    allowed, reason = limiter.allow(client_ip)
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Çok fazla analiz isteği ({reason} limit). Lütfen daha sonra tekrar dene.",
        )

    media_row = await get_media_item(
        session, payload.category, payload.external_id
    )
    if media_row is not None:
        cached = await get_cached_analysis(
            session,
            media_row.id,
            payload.language,
            PROMPT_VERSION,
            settings.gemini_model,
        )
        if cached is not None:
            if user is not None and user.history_enabled:
                try:
                    await record_analyze_history(
                        session,
                        user,
                        category=payload.category,
                        source=media_row.source,
                        external_id=media_row.external_id,
                        title=media_row.title,
                        release_date=str(media_row.release_year or ""),
                    )
                except Exception as exc:  # noqa: BLE001
                    logger.warning("Analiz geçmişi kaydedilemedi: %s", exc)
            return AnalysisResponse(
                analysis_id=cached.id,
                cached=True,
                latency_ms=0,
                result=Analysis.model_validate(cached.result_json),
                usage={},
            )

    try:
        if payload.category == "game":
            media = await steam.get_game(int(payload.external_id))
        else:
            media = await tmdb.get(payload.category, int(payload.external_id))
    except (TMDBError, SteamError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502, detail=f"Medya kaynağına ulaşılamadı: {exc}"
        ) from exc

    media_row = await get_or_create_media_item(session, media)
    cached = await get_cached_analysis(
        session,
        media_row.id,
        payload.language,
        PROMPT_VERSION,
        settings.gemini_model,
    )
    if cached is not None:
        if user is not None and user.history_enabled:
            try:
                await record_analyze_history(
                    session,
                    user,
                    category=media.category,
                    source=media.source,
                    external_id=media.external_id,
                    title=media.title,
                    release_date=media.release_date,
                    image_url=media.image_url,
                )
            except Exception as exc:  # noqa: BLE001
                logger.warning("Analiz geçmişi kaydedilemedi: %s", exc)
        return AnalysisResponse(
            analysis_id=cached.id,
            cached=True,
            latency_ms=0,
            result=Analysis.model_validate(cached.result_json),
            usage={},
        )

    started = time.perf_counter()
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_count = await session.scalar(
        select(func.count()).select_from(AnalysisRow).where(AnalysisRow.created_at >= today)
    )
    if int(today_count or 0) >= settings.daily_analysis_limit:
        raise HTTPException(
            status_code=503,
            detail="Günlük analiz limiti doldu. Lütfen yarın tekrar dene.",
        )

    facts_task = asyncio.create_task(
        _load_facts(
            tmdb,
            steam,
            settings,
            media,
            language=payload.language,
            region=payload.region,
        )
    )
    comments, errors = await _collect_comments(
        tmdb,
        trakt,
        steam,
        youtube,
        http,
        settings,
        media,
        settings.max_comments_per_source,
    )
    comments = dedupe_comments(comments)
    if len(comments) < 5:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Analiz için yeterli yorum bulunamadı.",
                "comment_count": len(comments),
                "source_errors": errors,
            },
        )

    try:
        analysis, usage = await summarize(
            http,
            settings,
            media,
            comments,
            language=LANGUAGE_NAMES.get(payload.language, "English"),
        )
    except httpx.TimeoutException as exc:
        raise HTTPException(
            status_code=504,
            detail="Analiz zaman aşımına uğradı. Lütfen tekrar dene.",
        ) from exc
    except (AnalysisError, httpx.HTTPError) as exc:
        message = str(exc) or type(exc).__name__
        raise HTTPException(status_code=502, detail=f"Analiz başarısız: {message}") from exc

    try:
        analysis.facts = await facts_task
    except Exception as exc:  # noqa: BLE001 - metadata is optional
        analysis.data_quality.limitations.append(
            f"Metaveri yüklenemedi: {str(exc)[:160]}"
        )

    if errors:
        analysis.data_quality.limitations.extend(
            [f"Kaynak hatası: {error[:160]}" for error in errors]
        )

    try:
        analysis.similar_media = await _resolve_similar(
            tmdb, steam, media, analysis, language=payload.language
        )
    except (TMDBError, SteamError, httpx.HTTPError) as exc:
        analysis.data_quality.limitations.append(
            f"Benzer içerik önerileri yüklenemedi: {str(exc)[:160]}"
        )

    latency_ms = int((time.perf_counter() - started) * 1000)
    saved = await save_analysis(
        session,
        media_row.id,
        payload.language,
        analysis,
        model=settings.gemini_model,
        prompt_version=PROMPT_VERSION,
        cost_usd_ticks=0,
        latency_ms=latency_ms,
        ttl_hours=settings.cache_ttl_hours,
    )
    await record_usage(
        session,
        saved.id,
        prompt_tokens=int(usage.get("promptTokenCount", 0)),
        output_tokens=int(usage.get("candidatesTokenCount", 0)),
        total_tokens=int(usage.get("totalTokenCount", 0)),
        cost_usd_ticks=0,
    )
    if user is not None and user.history_enabled:
        try:
            await record_analyze_history(
                session,
                user,
                category=media.category,
                source=media.source,
                external_id=media.external_id,
                title=media.title,
                release_date=media.release_date,
                image_url=media.image_url,
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning("Analiz geçmişi kaydedilemedi: %s", exc)
    return AnalysisResponse(
        analysis_id=saved.id,
        cached=False,
        latency_ms=latency_ms,
        result=analysis,
        usage=usage,
    )


@router.get("/analyses/{analysis_id}", response_model=AnalysisResponse)
async def get_analysis(
    analysis_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> AnalysisResponse:
    row = await session.get(AnalysisRow, analysis_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Analiz bulunamadı.")
    return AnalysisResponse(
        analysis_id=row.id,
        cached=True,
        latency_ms=0,
        result=Analysis.model_validate(row.result_json),
        usage={},
    )


@router.get("/analyses", response_model=list[AnalysisSummary])
async def list_analyses(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_session),
) -> list[AnalysisSummary]:
    rows = await session.scalars(
        select(AnalysisRow)
        .order_by(AnalysisRow.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    return [
        AnalysisSummary(
            analysis_id=row.id,
            title=row.media_item.title,
            sentiment=row.sentiment,
            created_at=row.created_at.isoformat(),
        )
        for row in rows
    ]


@router.post("/analysis-feedback", response_model=AnalysisFeedbackCount)
async def vote_analysis(
    payload: AnalysisFeedbackRequest,
    session: AsyncSession = Depends(get_session),
) -> AnalysisFeedbackCount:
    row = await session.get(AnalysisRow, payload.analysis_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Analiz bulunamadı.")

    existing = await session.scalars(
        select(AnalysisFeedback).where(
            AnalysisFeedback.analysis_id == payload.analysis_id,
            AnalysisFeedback.visitor_id == payload.visitor_id,
        )
    )
    feedback = existing.first()
    if feedback is None:
        session.add(
            AnalysisFeedback(
                analysis_id=payload.analysis_id,
                visitor_id=payload.visitor_id,
                vote=payload.vote,
            )
        )
    else:
        feedback.vote = payload.vote
    await session.commit()

    up = await session.scalar(
        select(func.count())
        .select_from(AnalysisFeedback)
        .where(
            AnalysisFeedback.analysis_id == payload.analysis_id,
            AnalysisFeedback.vote == "up",
        )
    )
    down = await session.scalar(
        select(func.count())
        .select_from(AnalysisFeedback)
        .where(
            AnalysisFeedback.analysis_id == payload.analysis_id,
            AnalysisFeedback.vote == "down",
        )
    )
    return AnalysisFeedbackCount(up=int(up or 0), down=int(down or 0))


@router.get("/analysis-feedback/{analysis_id}", response_model=AnalysisFeedbackCount)
async def get_analysis_feedback(
    analysis_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> AnalysisFeedbackCount:
    row = await session.get(AnalysisRow, analysis_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Analiz bulunamadı.")

    up = await session.scalar(
        select(func.count())
        .select_from(AnalysisFeedback)
        .where(
            AnalysisFeedback.analysis_id == analysis_id,
            AnalysisFeedback.vote == "up",
        )
    )
    down = await session.scalar(
        select(func.count())
        .select_from(AnalysisFeedback)
        .where(
            AnalysisFeedback.analysis_id == analysis_id,
            AnalysisFeedback.vote == "down",
        )
    )
    return AnalysisFeedbackCount(up=int(up or 0), down=int(down or 0))


@router.get("/admin/usage")
async def admin_usage(
    x_admin_token: str | None = Header(default=None, alias="X-Admin-Token"),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> dict:
    if not settings.admin_token or x_admin_token != settings.admin_token:
        raise HTTPException(status_code=401, detail="Yetkisiz.")

    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    analyses = await session.scalar(
        select(func.count()).select_from(AnalysisRow).where(AnalysisRow.created_at >= today)
    )
    tokens = await session.scalar(
        select(func.coalesce(func.sum(UsageEvent.total_tokens), 0)).where(
            UsageEvent.created_at >= today
        )
    )
    cost_ticks = await session.scalar(
        select(func.coalesce(func.sum(UsageEvent.cost_usd_ticks), 0)).where(
            UsageEvent.created_at >= today
        )
    )
    return {
        "date": today.date().isoformat(),
        "analyses": int(analyses or 0),
        "tokens": int(tokens or 0),
        "cost_usd_ticks": int(cost_ticks or 0),
    }
