from __future__ import annotations

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from src.backend.app.analysis import (
    Analysis,
    Aspect,
    CommentSentimentItem,
    DataQuality,
    SentimentBreakdown,
    SourceRef,
    SpoilerSection,
)
from src.backend.app.db import init_db
from src.backend.app.models import Media
from src.backend.app.services.cache import (
    get_cached_analysis,
    get_media_item,
    get_or_create_media_item,
    save_analysis,
)


def make_analysis(sentiment: str = "mixed") -> Analysis:
    return Analysis(
        overall_sentiment=sentiment,
        verdict="maybe",
        verdict_reason="Mixed audience response.",
        audience_consensus="Visuals are praised; pacing divides viewers.",
        spoiler_free_summary="A visually strong film with divided pacing opinions.",
        spoiler_section=SpoilerSection(summary="Ending divides viewers.", details=["Ending"]),
        sentiment_breakdown=SentimentBreakdown(
            positive=1, neutral=0, negative=0, total=1, coverage=1.0
        ),
        comment_sentiments=[
            CommentSentimentItem(
                url="https://trakt.tv/comments/1", sentiment="positive"
            )
        ],
        who_should_watch=["Visuals fans"],
        who_should_skip=["Pacing-sensitive viewers"],
        praised_aspects=[
            Aspect(
                topic="Visuals",
                summary="Viewers praise the cinematography.",
                source_urls=["https://trakt.tv/comments/1"],
            )
        ],
        criticized_aspects=[],
        data_quality=DataQuality(sufficient=True, limitations=[]),
        sources=[
            SourceRef(
                platform="trakt",
                url="https://trakt.tv/comments/1",
                title="Trakt",
            )
        ],
    )


@pytest.mark.asyncio
async def test_cache_round_trip_and_expiry() -> None:
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
    )
    await init_db(engine)
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    movie = Media(
        source="tmdb",
        external_id="1",
        category="movie",
        title="Dune: Part Two",
        release_date="2024-03-01",
    )
    async with sessions() as session:
        media = await get_or_create_media_item(session, movie)
        await save_analysis(
            session,
            media.id,
            "tr",
            make_analysis(),
            model="gemini-test",
            prompt_version="v1",
            cost_usd_ticks=100,
            latency_ms=1200,
            ttl_hours=24,
        )

        cached = await get_cached_analysis(session, media.id, "tr", "v1", "gemini-test")
        assert cached is not None
        assert cached.result_json["overall_sentiment"] == "mixed"
        assert cached.sources[0].url == "https://trakt.tv/comments/1"

        await save_analysis(
            session,
            media.id,
            "tr",
            make_analysis("positive"),
            model="gemini-test",
            prompt_version="v1b",
            cost_usd_ticks=100,
            latency_ms=1200,
            ttl_hours=-1,
        )
        expired = await get_cached_analysis(session, media.id, "tr", "v1b", "gemini-test")
        assert expired is None

    await engine.dispose()


@pytest.mark.asyncio
async def test_media_identity_separates_movie_series_and_game() -> None:
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
    )
    await init_db(engine)
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    entries = [
        Media(
            source="tmdb",
            external_id="1396",
            category="movie",
            title="Movie with the same numeric ID",
            release_date="2020-01-01",
        ),
        Media(
            source="tmdb",
            external_id="1396",
            category="series",
            title="Breaking Bad",
            release_date="2008-01-20",
        ),
        Media(
            source="steam",
            external_id="1396",
            category="game",
            title="A game with the same numeric ID",
            release_date="2022",
        ),
    ]

    async with sessions() as session:
        rows = [await get_or_create_media_item(session, entry) for entry in entries]
        await session.commit()
        movie_row, series_row, game_row = rows

        assert len({row.id for row in rows}) == 3
        assert movie_row.tmdb_id == 1396
        assert series_row.tmdb_id is None
        assert game_row.tmdb_id is None
        assert (
            await get_media_item(session, "movie", "1396")
        ).id == movie_row.id
        assert (
            await get_media_item(session, "series", "1396")
        ).id == series_row.id
        assert (
            await get_media_item(session, "game", "1396")
        ).id == game_row.id

    await engine.dispose()
