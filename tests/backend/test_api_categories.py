from __future__ import annotations

import json

import httpx
import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from src.backend.app.config import Settings, get_settings
from src.backend.app.db import init_db
from src.backend.app.dependencies import get_http_client, get_rate_limiter, get_session
from src.backend.app.main import app
from src.backend.app.services.limits import SlidingWindowLimiter

SERIES_REVIEWS = [
    {
        "author": "seriestv",
        "content": "The character writing and slow-burn story are exceptional.",
        "url": "https://www.themoviedb.org/review/series-1",
    },
    {
        "author": "second",
        "content": "Some episodes drag, but the performances remain strong.",
        "url": "https://www.themoviedb.org/review/series-2",
    },
]

SHOW_COMMENTS = [
    {
        "id": 11,
        "comment": "The season arcs pay off and the cast is consistently great.",
        "likes": 15,
        "user": {"username": "show-one"},
    },
    {
        "id": 12,
        "comment": "The final season pacing divided the audience.",
        "likes": 7,
        "user": {"username": "show-two"},
    },
]

STEAM_REVIEWS = [
    {
        "author": {"steamid": "76561198000000001"},
        "review": "The combat and world design are ambitious and rewarding.",
        "timestamp_created": 1710000000,
        "votes_up": 25,
    },
    {
        "author": {"steamid": "76561198000000002"},
        "review": "Performance improves after patches, but the PC port still stutters.",
        "timestamp_created": 1710000100,
        "votes_up": 12,
    },
    {
        "author": {"steamid": "76561198000000003"},
        "review": "A huge game with excellent exploration and a steep learning curve.",
        "timestamp_created": 1710000200,
        "votes_up": 8,
    },
]

YOUTUBE_COMMENTS = [
    {
        "snippet": {
            "topLevelComment": {
                "id": "yt-series-1",
                "snippet": {
                    "textOriginal": "The long-form storytelling is worth the patience.",
                    "authorDisplayName": "yt-one",
                    "publishedAt": "2024-03-05T00:00:00Z",
                    "likeCount": 15,
                },
            }
        }
    },
    {
        "snippet": {
            "topLevelComment": {
                "id": "yt-series-2",
                "snippet": {
                    "textOriginal": "Some viewers will find the pacing too slow.",
                    "authorDisplayName": "yt-two",
                    "publishedAt": "2024-03-06T00:00:00Z",
                    "likeCount": 9,
                },
            }
        }
    },
]

STEAM_URLS = [
    f"https://steamcommunity.com/profiles/{item['author']['steamid']}/recommended/1245620/"
    for item in STEAM_REVIEWS
]
YOUTUBE_SERIES_URLS = [
    f"https://www.youtube.com/watch?v=series-video&lc={item['snippet']['topLevelComment']['id']}"
    for item in YOUTUBE_COMMENTS
]
URLS = [
    *[review["url"] for review in SERIES_REVIEWS],
    *[f"https://trakt.tv/comments/{item['id']}" for item in SHOW_COMMENTS],
    *STEAM_URLS,
    *YOUTUBE_SERIES_URLS,
]

GEMINI_ANALYSIS = {
    "overall_sentiment": "mixed",
    "audience_consensus": "Yorumlar güçlü yönleri ve tempoyu birlikte tartışıyor.",
    "spoiler_free_summary": "Güçlü anlatım ve teknik yönler, değişken tempo ile birlikte anılıyor.",
    "spoiler_section": {
        "summary": "Sezon finali ve karakter kararları tartışılıyor.",
        "details": ["Final tercihi", "Karakter gelişimi"],
    },
    "who_should_watch": ["Uzun anlatı sevenler"],
    "who_should_skip": ["Hızlı tempo bekleyenler"],
    "comment_sentiments": [
        {"url": url, "sentiment": "positive"} for url in URLS
    ],
    "praised_aspects": [
        {
            "topic": "Anlatım",
            "summary": "Karakterler ve dünya tasarımı övülüyor.",
            "source_urls": [URLS[0], URLS[2]],
        }
    ],
    "criticized_aspects": [
        {
            "topic": "Tempo",
            "summary": "Tempo ve performans eleştiriliyor.",
            "source_urls": [URLS[1], URLS[4]],
        }
    ],
    "data_quality": {"sufficient": True, "limitations": []},
    "sources": [
        {"platform": "tmdb", "url": URLS[0], "title": "TMDB"},
        {"platform": "trakt", "url": URLS[2], "title": "Trakt"},
        {"platform": "steam", "url": URLS[4], "title": "Steam"},
        {"platform": "youtube", "url": URLS[6], "title": "YouTube"},
    ],
}


@pytest.mark.asyncio
async def test_series_and_game_search_and_analysis(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[str] = []

    async def fake_lookup_hltb(title: str, timeout: float = 12) -> dict[str, float]:
        return {"main": 60.1, "extra": 101.4, "completionist": 136.3}

    monkeypatch.setattr(
        "src.backend.app.discovery.lookup_hltb",
        fake_lookup_hltb,
    )

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        calls.append(path)
        if path == "/3/movie/popular":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 603,
                            "title": "The Matrix",
                            "release_date": "1999-03-31",
                            "poster_path": "/matrix.jpg",
                        }
                    ]
                },
            )
        if path == "/3/tv/popular":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 1396,
                            "name": "Breaking Bad",
                            "first_air_date": "2008-01-20",
                            "poster_path": "/bb.jpg",
                        }
                    ]
                },
            )
        if path == "/api.php":
            return httpx.Response(
                200,
                json={
                    "1": {
                        "appid": 1245620,
                        "name": "ELDEN RING",
                        "ccu": 100,
                        "positive": 1000,
                    }
                },
            )
        if path == "/api/1.0/deals":
            return httpx.Response(
                200,
                json=[
                    {
                        "title": "ELDEN RING",
                        "steamAppID": "1245620",
                        "releaseDate": 1645747200,
                        "thumb": "https://cdn.example/elden-deal.jpg",
                    }
                ],
            )
        if path == "/api/featuredcategories":
            return httpx.Response(
                200,
                json={
                    "specials": {
                        "items": [
                            {
                                "id": 1245620,
                                "name": "ELDEN RING",
                                "header_image": "https://cdn.example/catalog-elden.jpg",
                            }
                        ]
                    }
                },
            )
        if path == "/3/search/tv":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 1396,
                            "name": "Breaking Bad",
                            "first_air_date": "2008-01-20",
                            "poster_path": "/bb.jpg",
                            "vote_count": 20000,
                        }
                    ]
                },
            )
        if path == "/3/tv/1396":
            return httpx.Response(
                200,
                json={
                    "id": 1396,
                    "name": "Breaking Bad",
                    "first_air_date": "2008-01-20",
                    "poster_path": "/bb.jpg",
                },
            )
        if path == "/3/tv/1396/reviews":
            return httpx.Response(200, json={"results": SERIES_REVIEWS})
        if path == "/search/tmdb/1396":
            return httpx.Response(200, json=[{"show": {"ids": {"trakt": 1388}}}])
        if path == "/shows/1388/comments":
            return httpx.Response(200, json=SHOW_COMMENTS)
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
                                "assets": {
                                    "asset_url_format": (
                                        "steam/apps/1245620/${FILENAME}?t=1"
                                    ),
                                    "header": "header.jpg",
                                    "raw_page_background": "page_bg_raw.jpg",
                                },
                                "release": {"steam_release_date": 1645747200},
                                "basic_info": {
                                    "short_description": "A vast action RPG.",
                                    "developers": [{"name": "FromSoftware, Inc."}],
                                    "publishers": [
                                        {"name": "Bandai Namco Entertainment"}
                                    ],
                                },
                                "platforms": {"windows": True},
                                "trailers": {
                                    "highlights": [
                                        {
                                            "trailer_name": "Launch Trailer",
                                            "adaptive_trailers": [
                                                {
                                                    "cdn_path": "trailer.m3u8",
                                                    "encoding": "hls_h264",
                                                }
                                            ],
                                        }
                                    ]
                                },
                                "screenshots": {
                                    "all_ages_screenshots": [
                                        {
                                            "filename": (
                                                "steam/apps/1245620/screen.jpg"
                                            )
                                        }
                                    ]
                                },
                                "game_rating": {
                                    "agency": 2,
                                    "rating": "16",
                                    "descriptors": [
                                        "Violence",
                                        "In-Game Purchases",
                                    ],
                                    "required_age": 0,
                                },
                            }
                        ]
                    }
                },
            )
        if path == "/IUserReviewsService/GetAppReviews/v1/":
            return httpx.Response(
                200,
                json={"response": {"reviews": STEAM_REVIEWS}},
            )
        if path == "/youtube/v3/search":
            return httpx.Response(
                200,
                json={"items": [{"id": {"videoId": "series-video"}}]},
            )
        if path == "/youtube/v3/commentThreads":
            return httpx.Response(200, json={"items": YOUTUBE_COMMENTS})
        if path.endswith(":generateContent"):
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {"content": {"parts": [{"text": json.dumps(GEMINI_ANALYSIS)}]}}
                    ],
                    "usageMetadata": {
                        "promptTokenCount": 200,
                        "candidatesTokenCount": 100,
                        "totalTokenCount": 300,
                    },
                },
            )
        return httpx.Response(404, json={"error": path})

    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
    )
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
        hltb_enabled=True,
    )
    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_http_client] = override_http
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_rate_limiter] = lambda: SlidingWindowLimiter(100, 100)

    try:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport, base_url="http://test"
        ) as client:
            catalog_movie = await client.get(
                "/api/catalog",
                params={"category": "movie", "offset": 0, "limit": 30},
            )
            catalog_series = await client.get(
                "/api/catalog",
                params={"category": "series", "offset": 0, "limit": 30},
            )
            catalog_game = await client.get(
                "/api/catalog",
                params={"category": "game", "offset": 0, "limit": 30},
            )
            series_search = await client.get(
                "/api/search", params={"category": "series", "q": "Breaking Bad"}
            )
            game_search = await client.get(
                "/api/search", params={"category": "game", "q": "Elden Ring"}
            )
            game_preview = await client.get(
                "/api/preview/game/1245620",
                params={"language": "tr", "region": "TR"},
            )
            series_analysis = await client.post(
                "/api/analyses",
                json={"category": "series", "external_id": "1396", "language": "tr"},
            )
            calls_after_series = len(calls)
            series_cached = await client.post(
                "/api/analyses",
                json={"category": "series", "external_id": "1396", "language": "tr"},
            )
            calls_after_cached = len(calls)
            game_analysis = await client.post(
                "/api/analyses",
                json={"category": "game", "external_id": "1245620", "language": "tr"},
            )
            calls_after_game = len(calls)
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()

    assert catalog_movie.status_code == 200, catalog_movie.text
    assert catalog_movie.json()["category"] == "movie"
    assert catalog_movie.json()["items"][0]["image_url"].endswith("/matrix.jpg")
    assert catalog_series.status_code == 200, catalog_series.text
    assert catalog_series.json()["items"][0]["title"] == "Breaking Bad"
    assert catalog_game.status_code == 200, catalog_game.text
    assert catalog_game.json()["items"][0]["title"] == "ELDEN RING"

    assert series_search.status_code == 200, series_search.text
    assert series_search.json()[0]["category"] == "series"
    assert series_search.json()[0]["external_id"] == "1396"

    assert game_search.status_code == 200, game_search.text
    assert game_search.json()[0]["category"] == "game"
    assert game_search.json()[0]["external_id"] == "1245620"

    assert game_preview.status_code == 200, game_preview.text
    preview_body = game_preview.json()
    assert preview_body["trailer_mp4_url"].endswith("trailer.m3u8")
    assert preview_body["developers"] == ["FromSoftware, Inc."]
    assert preview_body["facts"]["age_rating"] == "16+"
    assert preview_body["facts"]["hltb_main_hours"] == 60.1
    assert preview_body["facts"]["hltb_extra_hours"] == 101.4
    assert preview_body["facts"]["hltb_completionist_hours"] == 136.3

    assert series_analysis.status_code == 200, series_analysis.text
    series_body = series_analysis.json()
    assert series_body["cached"] is False
    assert {source["platform"] for source in series_body["result"]["sources"]} <= {
        "tmdb",
        "trakt",
        "youtube",
    }
    assert series_cached.status_code == 200, series_cached.text
    assert series_cached.json()["cached"] is True
    assert calls_after_cached == calls_after_series

    assert game_analysis.status_code == 200, game_analysis.text
    game_body = game_analysis.json()
    assert game_body["cached"] is False
    assert "steam" in {
        source["platform"] for source in game_body["result"]["sources"]
    }
    assert calls_after_game > calls_after_cached
