from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..analysis import Analysis as AnalysisResult
from ..db import Analysis, AnalysisSource, MediaItem, UsageEvent
from ..models import Movie


async def get_or_create_media_item(session: AsyncSession, movie: Movie) -> MediaItem:
    result = await session.scalars(select(MediaItem).where(MediaItem.tmdb_id == movie.tmdb_id))
    item = result.first()
    if item is None:
        item = MediaItem(
            tmdb_id=movie.tmdb_id,
            title=movie.title,
            original_title=movie.original_title,
            release_year=int(movie.release_date[:4]) if movie.release_date else None,
        )
        session.add(item)
        await session.flush()
    else:
        item.title = movie.title or item.title
        item.original_title = movie.original_title or item.original_title
        if movie.release_date:
            item.release_year = int(movie.release_date[:4])
    return item


async def get_media_item_by_tmdb_id(
    session: AsyncSession, tmdb_id: int
) -> MediaItem | None:
    result = await session.scalars(select(MediaItem).where(MediaItem.tmdb_id == tmdb_id))
    return result.first()


async def get_cached_analysis(
    session: AsyncSession,
    media_item_id: UUID,
    language: str,
    prompt_version: str,
    model: str,
) -> Analysis | None:
    now = datetime.now(timezone.utc)
    result = await session.scalars(
        select(Analysis).where(
            Analysis.media_item_id == media_item_id,
            Analysis.language == language,
            Analysis.prompt_version == prompt_version,
            Analysis.model == model,
            Analysis.status == "completed",
            Analysis.expires_at > now,
        )
    )
    return result.first()


async def save_analysis(
    session: AsyncSession,
    media_item_id: UUID,
    language: str,
    result: AnalysisResult,
    model: str,
    prompt_version: str,
    cost_usd_ticks: int,
    latency_ms: int,
    ttl_hours: int,
) -> Analysis:
    now = datetime.now(timezone.utc)
    existing = await session.scalars(
        select(Analysis).where(
            Analysis.media_item_id == media_item_id,
            Analysis.language == language,
            Analysis.prompt_version == prompt_version,
            Analysis.model == model,
        )
    )
    analysis = existing.first()

    if analysis is None:
        analysis = Analysis(
            media_item_id=media_item_id,
            language=language,
            model=model,
            prompt_version=prompt_version,
            result_json={},
            expires_at=now,
        )
        session.add(analysis)
    else:
        analysis.sources.clear()

    analysis.status = "completed"
    analysis.sentiment = result.overall_sentiment
    analysis.result_json = result.model_dump(mode="json")
    analysis.cost_usd_ticks = cost_usd_ticks
    analysis.latency_ms = latency_ms
    analysis.created_at = now
    analysis.expires_at = now + timedelta(hours=ttl_hours)

    for source in result.sources:
        analysis.sources.append(
            AnalysisSource(platform=source.platform, url=source.url, title=source.title)
        )

    await session.commit()
    return analysis


async def record_usage(
    session: AsyncSession,
    analysis_id: UUID,
    prompt_tokens: int,
    output_tokens: int,
    total_tokens: int,
    cost_usd_ticks: int,
) -> None:
    session.add(
        UsageEvent(
            analysis_id=analysis_id,
            prompt_tokens=prompt_tokens,
            output_tokens=output_tokens,
            total_tokens=total_tokens,
            cost_usd_ticks=cost_usd_ticks,
        )
    )
    await session.commit()
