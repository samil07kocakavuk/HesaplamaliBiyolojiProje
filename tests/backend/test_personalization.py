from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from datetime import date, timedelta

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
def personal_client():
    discovery._steam_genre_cache.clear()
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    asyncio.run(init_db(engine))

    settings = Settings(
        app_env="development",
        auth_secret_key="personalization-test-secret",
        tmdb_read_token="test-tmdb-token",
    )
    limiter = SlidingWindowLimiter(per_hour=100, per_day=500)

    today = date.today()
    three_days_ago = (today - timedelta(days=3)).isoformat()
    in_four_days = (today + timedelta(days=4)).isoformat()
    in_twenty_days = (today + timedelta(days=20)).isoformat()

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path

        # TV Episode details
        if path == "/3/tv/95396":  # Severance
            return httpx.Response(
                200,
                json={
                    "id": 95396,
                    "name": "Severance",
                    "poster_path": "/severance.jpg",
                    "status": "Returning Series",
                    "in_production": True,
                    "number_of_seasons": 2,
                    "last_episode_to_air": {
                        "season_number": 2,
                        "episode_number": 5,
                        "name": "Trojan's Horse",
                        "air_date": three_days_ago,
                        "overview": "Lumon tightens control.",
                        "still_path": "/sev_s2e5.jpg",
                    },
                    "next_episode_to_air": {
                        "season_number": 2,
                        "episode_number": 6,
                        "name": "Attila",
                        "air_date": in_four_days,
                        "overview": "Mark uncovers a clue.",
                        "still_path": "/sev_s2e6.jpg",
                    },
                },
            )
        if path == "/3/tv/1396":  # Breaking Bad (Ended)
            return httpx.Response(
                200,
                json={
                    "id": 1396,
                    "name": "Breaking Bad",
                    "poster_path": "/bb.jpg",
                    "status": "Ended",
                    "in_production": False,
                    "number_of_seasons": 5,
                    "last_episode_to_air": {
                        "season_number": 5,
                        "episode_number": 16,
                        "name": "Felina",
                        "air_date": "2013-09-29",
                        "overview": "Series finale.",
                    },
                    "next_episode_to_air": None,
                },
            )
        if path == "/3/tv/94997":  # House of the Dragon (>7 days away)
            return httpx.Response(
                200,
                json={
                    "id": 94997,
                    "name": "House of the Dragon",
                    "poster_path": "/hotd.jpg",
                    "status": "Returning Series",
                    "in_production": True,
                    "number_of_seasons": 3,
                    "last_episode_to_air": {
                        "season_number": 2,
                        "episode_number": 8,
                        "name": "The Queen Who Ever Was",
                        "air_date": "2024-08-04",
                    },
                    "next_episode_to_air": {
                        "season_number": 3,
                        "episode_number": 1,
                        "name": "Fire and Blood",
                        "air_date": in_twenty_days,
                    },
                },
            )

        # Movie recommendations & similar for Dune: Part Two (693134)
        if path in {
            "/3/movie/693134/recommendations",
            "/3/movie/693134/similar",
        }:
            return httpx.Response(
                200,
                json={
                    "results": [
                        # Already in user's favorites — must be excluded!
                        {
                            "id": 693134,
                            "title": "Dune: Part Two",
                            "release_date": "2024-02-28",
                            "poster_path": "/dune2.jpg",
                        },
                        # Future unreleased movie — must be excluded!
                        {
                            "id": 999999,
                            "title": "Dune: Messiah Future",
                            "release_date": "2099-12-01",
                            "poster_path": "/future.jpg",
                        },
                        {
                            "id": 335984,
                            "title": "Blade Runner 2049",
                            "release_date": "2017-10-04",
                            "poster_path": "/br2049.jpg",
                            "popularity": 120.0,
                            "vote_count": 12000,
                        },
                        {
                            "id": 329865,
                            "title": "Arrival",
                            "release_date": "2016-11-10",
                            "poster_path": "/arrival.jpg",
                            "popularity": 95.0,
                            "vote_count": 15000,
                        },
                    ]
                },
            )

        # Search movie for history query "Interstellar"
        if path == "/3/search/movie":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 157336,
                            "title": "Interstellar",
                            "release_date": "2014-11-05",
                            "poster_path": "/interstellar.jpg",
                            "popularity": 210.0,
                            "vote_count": 32000,
                        }
                    ]
                },
            )

        # Steam StoreBrowse + SteamSpy genre recommendations for ELDEN RING (1245620)
        if path == "/IStoreBrowseService/GetItems/v1/":
            return httpx.Response(
                200,
                json={
                    "response": {
                        "store_items": [
                            {
                                "appid": 1245620,
                                "item_type": 0,
                                "name": "ELDEN RING",
                                "release": {"steam_release_date": 1645747200},
                                "basic_info": {
                                    "developers": [{"name": "FromSoftware, Inc."}],
                                    "publishers": [{"name": "Bandai Namco"}],
                                },
                            },
                            {
                                "appid": 814380,
                                "item_type": 0,
                                "name": "Sekiro: Shadows Die Twice",
                                "release": {"steam_release_date": 1553212800},
                                "basic_info": {
                                    "developers": [{"name": "FromSoftware, Inc."}],
                                    "publishers": [{"name": "Activision"}],
                                },
                            },
                        ]
                    }
                },
            )
        if path == "/api.php":
            if request.url.params.get("request") == "appdetails":
                return httpx.Response(
                    200,
                    json={
                        "appid": 1245620,
                        "name": "ELDEN RING",
                        "genre": "Action, RPG",
                        "tags": {"Souls-like": 12000, "RPG": 10000},
                    },
                )
            return httpx.Response(
                200,
                json={
                    "1245620": {
                        "appid": 1245620,
                        "name": "ELDEN RING",
                        "developer": "FromSoftware, Inc.",
                        "positive": 500000,
                    },
                    "814380": {
                        "appid": 814380,
                        "name": "Sekiro: Shadows Die Twice",
                        "developer": "FromSoftware, Inc.",
                        "positive": 260000,
                    },
                    "1086940": {
                        "appid": 1086940,
                        "name": "Baldur's Gate 3",
                        "developer": "Larian Studios",
                        "positive": 600000,
                    },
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


def _auth_headers(client: TestClient, email: str) -> dict[str, str]:
    reg = client.post(
        "/api/auth/register",
        json={"email": email, "password": "TestPassword123"},
    )
    assert reg.status_code == 201
    return {"Authorization": f"Bearer {reg.json()['access_token']}"}


def test_empty_user_gets_empty_episodes_and_recommendations(
    personal_client: TestClient,
) -> None:
    headers = _auth_headers(personal_client, "fresh@example.com")

    eps = personal_client.get("/api/profile/episodes", headers=headers)
    assert eps.status_code == 200
    assert eps.json() == {
        "badge_count": 0,
        "recent_episodes": [],
        "upcoming_episodes": [],
        "tracked_series": [],
    }

    recs = personal_client.get("/api/profile/recommendations", headers=headers)
    assert recs.status_code == 200
    assert recs.json() == {
        "has_signals": False,
        "seed_count": 0,
        "shelves": [],
    }


def test_series_episode_tracker_alerts_and_badge_count(
    personal_client: TestClient,
) -> None:
    headers = _auth_headers(personal_client, "seriesfan@example.com")

    for ext_id, title in [
        ("95396", "Severance"),
        ("1396", "Breaking Bad"),
        ("94997", "House of the Dragon"),
    ]:
        resp = personal_client.post(
            "/api/profile/favorites",
            headers=headers,
            json={"category": "series", "external_id": ext_id, "title": title},
        )
        assert resp.status_code == 200

    eps = personal_client.get("/api/profile/episodes?language=tr", headers=headers)
    assert eps.status_code == 200
    body = eps.json()

    # Only Severance has an episode within +/- 7 days -> badge_count == 1
    assert body["badge_count"] == 1
    assert len(body["recent_episodes"]) == 1
    assert body["recent_episodes"][0]["external_id"] == "95396"
    assert body["recent_episodes"][0]["days_delta"] == -3
    assert body["recent_episodes"][0]["episode"]["episode_number"] == 5

    # Upcoming includes Severance (+4d, badge=True) and House of the Dragon (+20d, badge=False)
    assert [e["external_id"] for e in body["upcoming_episodes"]] == ["95396", "94997"]
    assert body["upcoming_episodes"][0]["is_badge_worthy"] is True
    assert body["upcoming_episodes"][1]["is_badge_worthy"] is False

    # All 3 tracked series appear in tracked_series overview
    assert len(body["tracked_series"]) == 3
    assert body["tracked_series"][0]["external_id"] == "95396"
    assert body["tracked_series"][0]["has_new_alert"] is True


def test_personalized_recommendations_across_favorites_and_searches(
    personal_client: TestClient,
) -> None:
    headers = _auth_headers(personal_client, "cinephile@example.com")

    # Favorite a movie + a game, plus record a search query
    personal_client.post(
        "/api/profile/favorites",
        headers=headers,
        json={"category": "movie", "external_id": "693134", "title": "Dune: Part Two"},
    )
    personal_client.post(
        "/api/profile/favorites",
        headers=headers,
        json={"category": "game", "external_id": "1245620", "title": "ELDEN RING"},
    )
    personal_client.post(
        "/api/profile/history",
        headers=headers,
        json={"event_type": "search", "category": "movie", "query_text": "Interstellar"},
    )

    recs = personal_client.get(
        "/api/profile/recommendations?language=tr", headers=headers
    )
    assert recs.status_code == 200
    data = recs.json()
    assert data["has_signals"] is True
    shelf_ids = [s["id"] for s in data["shelves"]]
    assert "personal_for_you" in shelf_ids
    assert "personal_because_you_liked" in shelf_ids
    assert "personal_from_searches" in shelf_ids

    for shelf in data["shelves"]:
        returned_ids = {item["external_id"] for item in shelf["items"]}
        # Never recommends items already in library or unreleased future items
        assert "693134" not in returned_ids
        assert "1245620" not in returned_ids
        assert "999999" not in returned_ids

    for_you_items = {
        item["title"]
        for item in next(
            s for s in data["shelves"] if s["id"] == "personal_for_you"
        )["items"]
    }
    assert "Blade Runner 2049" in for_you_items
    assert "Baldur's Gate 3" in for_you_items

    # Category filter & Arabic localization check
    game_recs = personal_client.get(
        "/api/profile/recommendations?category=game&language=ar", headers=headers
    )
    assert game_recs.status_code == 200
    game_shelves = game_recs.json()["shelves"]
    assert len(game_shelves) >= 1
    assert game_shelves[0]["title"] == "موصى به لك"
    assert all(
        item["category"] == "game"
        for shelf in game_shelves
        for item in shelf["items"]
    )
