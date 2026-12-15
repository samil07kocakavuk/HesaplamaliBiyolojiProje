from __future__ import annotations

import httpx
import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from src.backend.app import discovery
from src.backend.app.config import Settings, get_settings
from src.backend.app.db import init_db
from src.backend.app.dependencies import get_http_client, get_rate_limiter, get_session
from src.backend.app.main import app
from src.backend.app.services.limits import SlidingWindowLimiter


@pytest.mark.asyncio
async def test_shelves_dedupe_suggest_awards_and_rich_preview() -> None:
    discovery._shelves_cache.clear()
    discovery._discover_states.clear()
    discovery._preview_meta_cache.clear()
    discovery._steam_genre_cache.clear()
    discovery._award_media_cache.clear()

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/3/movie/popular":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 693134,
                            "title": "Dune: Part Two",
                            "release_date": "2024-02-28",
                            "poster_path": "/dune2.jpg",
                            "vote_count": 5200,
                        },
                        {
                            "id": 157336,
                            "title": "Interstellar",
                            "release_date": "2014-11-05",
                            "poster_path": "/interstellar.jpg",
                            "vote_count": 24000,
                        },
                    ]
                },
            )
        if (
            path == "/3/discover/movie"
            and request.url.params.get("with_origin_country")
        ):
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 278,
                            "title": "The Shawshank Redemption",
                            "release_date": "1994-09-23",
                            "poster_path": "/shawshank.jpg",
                            "vote_count": 26000,
                        },
                        {
                            "id": 238,
                            "title": "The Godfather",
                            "release_date": "1972-03-14",
                            "poster_path": "/godfather.jpg",
                            "vote_count": 20000,
                        },
                    ]
                },
            )
        if path in {"/3/movie/top_rated", "/3/discover/movie"}:
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 693134,
                            "title": "Dune: Part Two",
                            "release_date": "2024-02-28",
                            "poster_path": "/dune2.jpg",
                            "vote_count": 5200,
                        },
                        {
                            "id": 278,
                            "title": "The Shawshank Redemption",
                            "release_date": "1994-09-23",
                            "poster_path": "/shawshank.jpg",
                            "vote_count": 26000,
                        },
                        {
                            "id": 238,
                            "title": "The Godfather",
                            "release_date": "1972-03-14",
                            "poster_path": "/godfather.jpg",
                            "vote_count": 20000,
                        },
                    ]
                },
            )
        if path == "/3/search/movie":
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
                            "vote_count": 5200,
                            "popularity": 420.5,
                        }
                    ]
                },
            )
        if path == "/3/search/person":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 137427,
                            "name": "Denis Villeneuve",
                            "known_for_department": "Directing",
                            "popularity": 48.0,
                            "profile_path": "/denis.jpg",
                            "known_for": [{"title": "Dune: Part Two"}, {"title": "Arrival"}],
                        }
                    ]
                },
            )
        if path == "/3/movie/693134":
            return httpx.Response(
                200,
                json={
                    "id": 693134,
                    "title": "Dune: Çöl Gezegeni Bölüm İki",
                    "original_title": "Dune: Part Two",
                    "release_date": "2024-02-28",
                    "poster_path": "/dune2.jpg",
                    "backdrop_path": "/dune2_bg.jpg",
                    "overview": "Paul Atreides Fremenlerle birleşir.",
                    "runtime": 166,
                    "budget": 190000000,
                    "revenue": 714400000,
                    "vote_average": 8.34,
                    "vote_count": 5200,
                    "genres": [{"name": "Bilim Kurgu"}, {"name": "Macera"}],
                    "credits": {
                        "crew": [
                            {
                                "id": 137427,
                                "name": "Denis Villeneuve",
                                "job": "Director",
                                "profile_path": "/denis.jpg",
                            }
                        ],
                        "cast": [
                            {
                                "id": 1190668,
                                "name": "Timothée Chalamet",
                                "character": "Paul Atreides",
                                "profile_path": "/tim.jpg",
                            }
                        ],
                    },
                    "videos": {
                        "results": [
                            {
                                "site": "YouTube",
                                "type": "Trailer",
                                "official": True,
                                "key": "Way9Dexny3w",
                            }
                        ]
                    },
                },
            )
        if path.startswith("/3/movie/") and path.count("/") == 3:
            mid = int(path.rsplit("/", 1)[-1])
            return httpx.Response(
                200,
                json={
                    "id": mid,
                    "title": f"Award Film {mid}",
                    "release_date": "2023-10-01",
                    "poster_path": f"/{mid}.jpg",
                },
            )
        if path == "/3/movie/693134/images":
            return httpx.Response(
                200,
                json={
                    "logos": [
                        {
                            "iso_639_1": "tr",
                            "file_path": "/dune2_logo_tr.png",
                            "vote_average": 5.5,
                        }
                    ]
                },
            )
        if path == "/3/movie/693134/release_dates":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "iso_3166_1": "TR",
                            "release_dates": [
                                {"certification": "13+", "descriptors": ["Violence"]}
                            ],
                        }
                    ]
                },
            )
        if path == "/3/movie/693134/watch/providers":
            return httpx.Response(
                200,
                json={
                    "results": {
                        "TR": {
                            "link": "https://www.themoviedb.org/movie/693134/watch",
                            "flatrate": [
                                {"provider_name": "Netflix"},
                                {"provider_name": "Amazon Prime Video"},
                            ],
                        }
                    }
                },
            )
        if path == "/api.php":
            return httpx.Response(
                200,
                json={
                    "1": {
                        "appid": 1245620,
                        "name": "ELDEN RING",
                        "ccu": 85000,
                        "positive": 650000,
                        "negative": 45000,
                    }
                },
            )
        if path == "/api/1.0/deals":
            return httpx.Response(
                200,
                json=[
                    {
                        "title": "Cyberpunk 2077",
                        "steamAppID": "1091500",
                        "releaseDate": 1607558400,
                        "steamRatingPercent": "84",
                        "steamRatingCount": "620000",
                    }
                ],
            )
        return httpx.Response(404, json={"error": path})

    engine = create_async_engine("sqlite+aiosqlite:///:memory:", poolclass=StaticPool)
    await init_db(engine)
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def override_session():
        async with sessions() as session:
            yield session

    async def override_http():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            yield client

    settings = Settings(
        tmdb_read_token="test",
        trakt_client_id="test",
        youtube_api_key="test",
        gemini_api_key="test",
        gemini_model="gemini-test",
        hltb_enabled=False,
    )
    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_http_client] = override_http
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_rate_limiter] = lambda: SlidingWindowLimiter(100, 100)

    try:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            shelves_resp = await client.get(
                "/api/shelves",
                params={"category": "movie", "language": "es", "region": "ES"},
            )
            suggest_resp = await client.get(
                "/api/suggest",
                params={"q": "Denis", "category": "movie", "language": "tr"},
            )
            award_resp = await client.get(
                "/api/discover",
                params={"category": "movie", "award": "oscar", "limit": 12},
            )
            preview = await client.get(
                "/api/preview/movie/693134",
                params={"language": "tr", "region": "TR"},
            )
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()

    assert shelves_resp.status_code == 200
    shelves_data = shelves_resp.json()
    assert shelves_data["region"] == "ES"
    assert shelves_data["shelves"][0]["title"] == "Tendencias de la Semana"
    # Verify Dune: Part Two in shelf 0 was deduplicated from shelf 1!
    shelf0_ids = {m["external_id"] for m in shelves_data["shelves"][0]["items"]}
    shelf1_ids = {m["external_id"] for m in shelves_data["shelves"][1]["items"]}
    assert "693134" in shelf0_ids
    assert "693134" not in shelf1_ids

    assert suggest_resp.status_code == 200
    assert suggest_resp.json()["people"][0]["name"] == "Denis Villeneuve"

    assert award_resp.status_code == 200
    assert len(award_resp.json()["items"]) >= 5

    assert preview.status_code == 200
    prev_body = preview.json()
    assert prev_body["backdrop_url"].endswith("/dune2_bg.jpg")
    assert prev_body["logo_url"].endswith("/dune2_logo_tr.png")
    assert prev_body["trailer_youtube_key"] == "Way9Dexny3w"
    assert prev_body["revenue"] == 714400000
    assert prev_body["directors"][0]["name"] == "Denis Villeneuve"
    assert prev_body["cast"][0]["name"] == "Timothée Chalamet"
    assert {p["slug"] for p in prev_body["watch_providers"]} == {"netflix", "prime"}


@pytest.mark.asyncio
async def test_translate_keywords_localizes_and_caches() -> None:
    from src.backend.app.analysis import _KEYWORD_TRANSLATION_CACHE, translate_keywords

    _KEYWORD_TRANSLATION_CACHE.clear()
    calls = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": '["zaman yolculuğu", "yapay zeka", "distopya"]'
                                }
                            ]
                        }
                    }
                ]
            },
        )

    settings = Settings(gemini_api_key="test", gemini_model="gemini-test")
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        translated = await translate_keywords(
            http, settings, ["time travel", "artificial intelligence", "dystopia"], "Turkish"
        )
        cached = await translate_keywords(
            http, settings, ["time travel", "artificial intelligence", "dystopia"], "Turkish"
        )
        english = await translate_keywords(
            http, settings, ["time travel", "artificial intelligence", "dystopia"], "English"
        )

    assert translated == ["zaman yolculuğu", "yapay zeka", "distopya"]
    assert cached == ["zaman yolculuğu", "yapay zeka", "distopya"]
    assert english == ["time travel", "artificial intelligence", "dystopia"]
    assert calls == 1


@pytest.mark.asyncio
async def test_translate_keywords_fallbacks_on_error() -> None:
    from src.backend.app.analysis import _KEYWORD_TRANSLATION_CACHE, translate_keywords

    _KEYWORD_TRANSLATION_CACHE.clear()

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={"error": "boom"})

    settings = Settings(gemini_api_key="test", gemini_model="gemini-test")
    original = ["space", "survival"]
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        result = await translate_keywords(http, settings, original, "Turkish")

    assert result == original


def test_provider_links_use_real_provider_pages() -> None:
    assert discovery._provider_slug("BluTV") == "blutv"
    links = discovery._build_provider_links(
        [("BluTV", "")],
        "Dune",
        "693134",
        "https://www.themoviedb.org/movie/693134/watch?locale=TR",
    )
    assert links[0].slug == "blutv"
    assert links[0].url.startswith("https://www.blutv.com/")

    fallback = discovery._build_provider_links(
        [("Local Stream", "")],
        "Dune",
        "693134",
        "https://www.themoviedb.org/movie/693134/watch?locale=TR",
    )
    assert fallback[0].url.startswith("https://www.themoviedb.org/")
    assert "google.com" not in fallback[0].url
