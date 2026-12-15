from __future__ import annotations

from collections.abc import AsyncIterator
from functools import lru_cache

import httpx
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from .config import Settings, get_settings
from .db import async_session_factory
from .integrations.steam import SteamClient
from .integrations.tmdb import TMDBClient
from .integrations.trakt import TraktClient
from .integrations.watchmode import WatchmodeClient
from .integrations.youtube import YouTubeClient
from .services.limits import SlidingWindowLimiter


async def get_http_client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(
        timeout=180.0,
        follow_redirects=True,
        headers={"User-Agent": "MediaPulse/0.1"},
    ) as client:
        yield client


async def get_session() -> AsyncIterator[AsyncSession]:
    async with async_session_factory() as session:
        yield session


def get_tmdb_client(
    http: httpx.AsyncClient = Depends(get_http_client),
    settings: Settings = Depends(get_settings),
) -> TMDBClient:
    return TMDBClient(http, settings)


def get_trakt_client(
    http: httpx.AsyncClient = Depends(get_http_client),
    settings: Settings = Depends(get_settings),
) -> TraktClient:
    return TraktClient(http, settings)


def get_youtube_client(
    http: httpx.AsyncClient = Depends(get_http_client),
    settings: Settings = Depends(get_settings),
) -> YouTubeClient:
    return YouTubeClient(http, settings)


def get_steam_client(
    http: httpx.AsyncClient = Depends(get_http_client),
    settings: Settings = Depends(get_settings),
) -> SteamClient:
    return SteamClient(http, settings)


def get_watchmode_client(
    http: httpx.AsyncClient = Depends(get_http_client),
    settings: Settings = Depends(get_settings),
) -> WatchmodeClient:
    return WatchmodeClient(http, settings)


@lru_cache
def get_rate_limiter() -> SlidingWindowLimiter:
    settings = get_settings()
    return SlidingWindowLimiter(settings.rate_limit_per_hour, settings.rate_limit_per_day)
