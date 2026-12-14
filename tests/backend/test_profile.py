from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from src.backend.app import discovery
from src.backend.app.config import Settings, get_settings
from src.backend.app.db import init_db
from src.backend.app.dependencies import get_http_client, get_rate_limiter, get_session
from src.backend.app.main import app
from src.backend.app.services.limits import SlidingWindowLimiter


@pytest.fixture
def profile_client():
    discovery._discover_states.clear()
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    asyncio.run(init_db(engine))

    settings = Settings(
        app_env="development",
        auth_secret_key="profile-test-secret",
        tmdb_read_token="test-tmdb-token",
    )
    limiter = SlidingWindowLimiter(per_hour=100, per_day=500)

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/3/search/movie":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 693134,
                            "title": "Dune: Part Two",
                            "release_date": "2024-02-28",
                            "poster_path": "/dune2.jpg",
                            "genre_ids": [878, 12],
                            "vote_average": 8.3,
                            "vote_count": 5000,
                            "popularity": 300.0,
                        }
                    ]
                },
            )
        return httpx.Response(200, json={"results": []})

    transport = httpx.MockTransport(handler)

    async def override_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    async def override_http() -> AsyncIterator[httpx.AsyncClient]:
        async with httpx.AsyncClient(transport=transport) as client:
            yield client

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_http_client] = override_http
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_rate_limiter] = lambda: limiter

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    asyncio.run(engine.dispose())


def _register_and_headers(client: TestClient, email: str) -> dict[str, str]:
    resp = client.post(
        "/api/auth/register",
        json={"email": email, "password": "TestPassword123"},
    )
    assert resp.status_code == 201
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_anonymous_cannot_access_profile_but_can_search(profile_client: TestClient) -> None:
    unauth = profile_client.get("/api/profile/favorites")
    assert unauth.status_code == 401

    anon_search = profile_client.get("/api/search?category=movie&q=Dune")
    assert anon_search.status_code == 200
    assert len(anon_search.json()) == 1


def test_favorites_and_watchlist_completed_statuses(profile_client: TestClient) -> None:
    headers_a = _register_and_headers(profile_client, "usera@example.com")
    headers_b = _register_and_headers(profile_client, "userb@example.com")

    # Add favorite movie via POST /api/profile/favorites
    fav_movie = profile_client.post(
        "/api/profile/favorites",
        headers=headers_a,
        json={
            "category": "movie",
            "external_id": "693134",
            "title": "Dune: Part Two",
            "release_date": "2024-02-28",
            "image_url": "https://image.tmdb.org/t/p/w500/dune2.jpg",
        },
    )
    assert fav_movie.status_code == 200
    assert fav_movie.json()["is_favorite"] is True
    assert fav_movie.json()["list_status"] == "none"

    # Add series with both favorite=True and list_status="watchlist"
    up_series = profile_client.put(
        "/api/profile/library",
        headers=headers_a,
        json={
            "category": "series",
            "external_id": "1396",
            "title": "Breaking Bad",
            "release_date": "2008-01-20",
            "is_favorite": True,
            "list_status": "watchlist",
        },
    )
    assert up_series.status_code == 200
    assert up_series.json()["removed"] is False
    assert up_series.json()["item"]["list_status"] == "watchlist"

    # Add game as completed (not favorite)
    up_game = profile_client.put(
        "/api/profile/library",
        headers=headers_a,
        json={
            "category": "game",
            "external_id": "1245620",
            "title": "ELDEN RING",
            "is_favorite": False,
            "list_status": "completed",
        },
    )
    assert up_game.status_code == 200
    assert up_game.json()["item"]["source"] == "steam"
    assert up_game.json()["item"]["is_favorite"] is False
    assert up_game.json()["item"]["list_status"] == "completed"

    # User B sees empty library (user isolation)
    assert profile_client.get("/api/profile/library", headers=headers_b).json() == []

    # Filter checks for User A
    favs = profile_client.get("/api/profile/favorites", headers=headers_a).json()
    assert {item["external_id"] for item in favs} == {"693134", "1396"}

    completed = profile_client.get(
        "/api/profile/library?list_status=completed", headers=headers_a
    ).json()
    assert [item["external_id"] for item in completed] == ["1245620"]

    # Unfavoriting Breaking Bad preserves its watchlist status
    rm_fav = profile_client.delete(
        "/api/profile/favorites/series/1396", headers=headers_a
    )
    assert rm_fav.status_code == 200
    assert rm_fav.json()["removed"] is True

    watchlist = profile_client.get(
        "/api/profile/library?list_status=watchlist", headers=headers_a
    ).json()
    assert len(watchlist) == 1
    assert watchlist[0]["external_id"] == "1396"
    assert watchlist[0]["is_favorite"] is False

    # Setting watchlist -> none when is_favorite is False auto-deletes the row
    cleared = profile_client.put(
        "/api/profile/library",
        headers=headers_a,
        json={
            "category": "series",
            "external_id": "1396",
            "title": "Breaking Bad",
            "list_status": "none",
        },
    )
    assert cleared.status_code == 200
    assert cleared.json()["removed"] is True

    # Unfavoriting Dune (which had list_status="none") deletes it completely
    profile_client.delete("/api/profile/favorites/movie/693134", headers=headers_a)
    remaining = profile_client.get("/api/profile/library", headers=headers_a).json()
    assert [item["external_id"] for item in remaining] == ["1245620"]


def test_history_recording_deduplication_privacy_and_deletion(
    profile_client: TestClient,
) -> None:
    headers = _register_and_headers(profile_client, "history@example.com")

    # Authenticated search & discover automatically record deduplicated search history
    s1 = profile_client.get("/api/search?category=movie&q=Dune", headers=headers)
    assert s1.status_code == 200
    s2 = profile_client.get("/api/discover?category=movie&q=dune", headers=headers)
    assert s2.status_code == 200

    # Explicit analyze history event
    rec = profile_client.post(
        "/api/profile/history",
        headers=headers,
        json={
            "event_type": "analyze",
            "category": "movie",
            "source": "tmdb",
            "external_id": "693134",
            "title": "Dune: Part Two",
            "release_date": "2024-02-28",
        },
    )
    assert rec.status_code == 200
    assert rec.json()["recorded"] is True

    hist = profile_client.get("/api/profile/history", headers=headers).json()
    # "Dune" + "dune" deduplicated into 1 search entry + 1 analyze entry = 2 total
    assert len(hist) == 2
    assert hist[0]["event_type"] == "analyze"
    assert hist[1]["event_type"] == "search"
    assert hist[1]["query_text"] == "dune"

    # Single entry delete
    search_entry_id = hist[1]["id"]
    del_one = profile_client.delete(
        f"/api/profile/history/{search_entry_id}", headers=headers
    )
    assert del_one.status_code == 200

    after_single = profile_client.get("/api/profile/history", headers=headers).json()
    assert len(after_single) == 1

    # Pause history recording via privacy toggle (PATCH /api/auth/me)
    toggle = profile_client.patch(
        "/api/auth/me", headers=headers, json={"history_enabled": False}
    )
    assert toggle.status_code == 200

    paused_rec = profile_client.post(
        "/api/profile/history",
        headers=headers,
        json={
            "event_type": "search",
            "category": "series",
            "query_text": "Severance",
        },
    )
    assert paused_rec.status_code == 200
    assert paused_rec.json()["recorded"] is False
    assert len(profile_client.get("/api/profile/history", headers=headers).json()) == 1

    # Bulk clear remaining history
    cleared = profile_client.delete("/api/profile/history", headers=headers)
    assert cleared.status_code == 200
    assert cleared.json()["deleted_count"] == 1
    assert profile_client.get("/api/profile/history", headers=headers).json() == []
