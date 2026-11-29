from __future__ import annotations

import asyncio
import time
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from .analysis import Analysis, AnalysisError, summarize
from .config import Settings, get_settings
from .db import Analysis as AnalysisRow
from .db import SourceFeedback, UsageEvent
from .dependencies import (
    get_http_client,
    get_rate_limiter,
    get_session,
    get_tmdb_client,
    get_trakt_client,
    get_youtube_client,
)
from .integrations.tmdb import TMDBClient, TMDBError
from .integrations.trakt import TraktClient
from .integrations.youtube import YouTubeClient
from .models import Comment
from .services.aggregate import dedupe_comments
from .services.cache import (
    get_cached_analysis,
    get_media_item_by_tmdb_id,
    get_or_create_media_item,
    record_usage,
    save_analysis,
)
from .services.limits import SlidingWindowLimiter

router = APIRouter(prefix="/api")
PROMPT_VERSION = "v2"


class MovieSearchItem(BaseModel):
    tmdb_id: int
    title: str
    release_date: str = ""
    poster_path: str = ""


class AnalysisRequest(BaseModel):
    tmdb_id: int = Field(gt=0)
    language: Literal["tr", "en"] = "tr"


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


class FeedbackRequest(BaseModel):
    analysis_id: UUID
    source_url: str = Field(min_length=1, max_length=2000)
    visitor_id: str = Field(min_length=8, max_length=64)
    vote: Literal["up", "down"]


class FeedbackCount(BaseModel):
    source_url: str
    up: int
    down: int


@router.get("/movies/search", response_model=list[MovieSearchItem])
async def search_movies(
    q: str = Query(min_length=1, max_length=120),
    year: int | None = Query(default=None, ge=1888, le=2100),
    tmdb: TMDBClient = Depends(get_tmdb_client),
) -> list[MovieSearchItem]:
    try:
        movies = await tmdb.search_movies(q, year)
    except TMDBError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return [
        MovieSearchItem(
            tmdb_id=movie.tmdb_id,
            title=movie.title,
            release_date=movie.release_date,
            poster_path=movie.poster_path,
        )
        for movie in movies
    ]


async def _collect_comments(
    tmdb: TMDBClient,
    trakt: TraktClient,
    youtube: YouTubeClient,
    movie_id: int,
    title: str,
    year: int | None,
    limit: int,
) -> tuple[list[Comment], list[str]]:
    results = await asyncio.gather(
        tmdb.reviews(movie_id, limit=limit),
        trakt.comments_for_tmdb(movie_id, limit=limit),
        youtube.comments_for_title(title, year, per_source=limit),
        return_exceptions=True,
    )
    comments: list[Comment] = []
    errors: list[str] = []
    for result in results:
        if isinstance(result, Exception):
            errors.append(f"{type(result).__name__}: {result}")
        else:
            comments.extend(result)
    return comments, errors


@router.post("/analyses", response_model=AnalysisResponse)
async def analyze(
    payload: AnalysisRequest,
    request: Request,
    session: AsyncSession = Depends(get_session),
    tmdb: TMDBClient = Depends(get_tmdb_client),
    trakt: TraktClient = Depends(get_trakt_client),
    youtube: YouTubeClient = Depends(get_youtube_client),
    http: httpx.AsyncClient = Depends(get_http_client),
    settings: Settings = Depends(get_settings),
    limiter: SlidingWindowLimiter = Depends(get_rate_limiter),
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

    media = await get_media_item_by_tmdb_id(session, payload.tmdb_id)
    if media is not None:
        cached = await get_cached_analysis(
            session, media.id, payload.language, PROMPT_VERSION, settings.gemini_model
        )
        if cached is not None:
            return AnalysisResponse(
                analysis_id=cached.id,
                cached=True,
                latency_ms=0,
                result=Analysis.model_validate(cached.result_json),
                usage={},
            )

    try:
        movie = await tmdb.get_movie(payload.tmdb_id)
    except TMDBError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    media = await get_or_create_media_item(session, movie)
    cached = await get_cached_analysis(
        session, media.id, payload.language, PROMPT_VERSION, settings.gemini_model
    )
    if cached is not None:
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

    comments, errors = await _collect_comments(
        tmdb,
        trakt,
        youtube,
        movie.tmdb_id,
        movie.title,
        int(movie.release_date[:4]) if movie.release_date else None,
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
            movie,
            comments,
            language="Turkish" if payload.language == "tr" else "English",
        )
    except httpx.TimeoutException as exc:
        raise HTTPException(
            status_code=504,
            detail="Analiz zaman aşımına uğradı. Lütfen tekrar dene.",
        ) from exc
    except (AnalysisError, httpx.HTTPError) as exc:
        message = str(exc) or type(exc).__name__
        raise HTTPException(status_code=502, detail=f"Analiz başarısız: {message}") from exc

    if errors:
        analysis.data_quality.limitations.extend(
            [f"Kaynak hatası: {error[:160]}" for error in errors]
        )

    latency_ms = int((time.perf_counter() - started) * 1000)
    saved = await save_analysis(
        session,
        media.id,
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


@router.post("/feedback", response_model=FeedbackCount)
async def vote_feedback(
    payload: FeedbackRequest,
    session: AsyncSession = Depends(get_session),
) -> FeedbackCount:
    row = await session.get(AnalysisRow, payload.analysis_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Analiz bulunamadı.")
    source_urls = {source.get("url") for source in row.result_json.get("sources", [])}
    if payload.source_url not in source_urls:
        raise HTTPException(status_code=400, detail="Kaynak bu analize ait değil.")

    existing = await session.scalars(
        select(SourceFeedback).where(
            SourceFeedback.analysis_id == payload.analysis_id,
            SourceFeedback.source_url == payload.source_url,
            SourceFeedback.visitor_id == payload.visitor_id,
        )
    )
    feedback = existing.first()
    if feedback is None:
        session.add(
            SourceFeedback(
                analysis_id=payload.analysis_id,
                source_url=payload.source_url,
                visitor_id=payload.visitor_id,
                vote=payload.vote,
            )
        )
    else:
        feedback.vote = payload.vote
    await session.commit()

    up = await session.scalar(
        select(func.count())
        .select_from(SourceFeedback)
        .where(
            SourceFeedback.analysis_id == payload.analysis_id,
            SourceFeedback.source_url == payload.source_url,
            SourceFeedback.vote == "up",
        )
    )
    down = await session.scalar(
        select(func.count())
        .select_from(SourceFeedback)
        .where(
            SourceFeedback.analysis_id == payload.analysis_id,
            SourceFeedback.source_url == payload.source_url,
            SourceFeedback.vote == "down",
        )
    )
    return FeedbackCount(
        source_url=payload.source_url, up=int(up or 0), down=int(down or 0)
    )


@router.get("/feedback/{analysis_id}", response_model=list[FeedbackCount])
async def get_feedback(
    analysis_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> list[FeedbackCount]:
    row = await session.get(AnalysisRow, analysis_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Analiz bulunamadı.")

    rows = await session.execute(
        select(SourceFeedback.source_url, SourceFeedback.vote, func.count())
        .where(SourceFeedback.analysis_id == analysis_id)
        .group_by(SourceFeedback.source_url, SourceFeedback.vote)
    )
    counts: dict[str, dict[str, int]] = {}
    for source_url, vote, count in rows:
        counts.setdefault(source_url, {"up": 0, "down": 0})[vote] = int(count)

    source_urls = [source.get("url") for source in row.result_json.get("sources", [])]
    return [
        FeedbackCount(
            source_url=source_url,
            up=counts.get(source_url, {}).get("up", 0),
            down=counts.get(source_url, {}).get("down", 0),
        )
        for source_url in source_urls
    ]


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
