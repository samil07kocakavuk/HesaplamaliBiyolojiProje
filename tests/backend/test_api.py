from __future__ import annotations

import json

import httpx
import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from src.backend.app.config import Settings, get_settings
from src.backend.app.db import init_db
from src.backend.app.dependencies import get_http_client, get_session
from src.backend.app.main import app

TMDB_REVIEWS = [
    {
        "author": "one",
        "content": "The cinematography is breathtaking and the sound design is excellent.",
        "created_at": "2024-03-01T00:00:00Z",
        "url": "https://www.themoviedb.org/review/1",
    },
    {
        "author": "two",
        "content": "The pacing is slow in the middle, but the performances carry the film.",
        "created_at": "2024-03-02T00:00:00Z",
        "url": "https://www.themoviedb.org/review/2",
    },
]

TRAKT_COMMENTS = [
    {
        "id": 1,
        "comment": "A visually stunning sequel with an incredible score and strong world building.",
        "likes": 20,
        "user": {"username": "trakt-one"},
        "created_at": "2024-03-03T00:00:00Z",
    },
    {
        "id": 2,
        "comment": "The second half drags and some characters feel underdeveloped.",
        "likes": 8,
        "user": {"username": "trakt-two"},
        "created_at": "2024-03-04T00:00:00Z",
    },
]

YOUTUBE_COMMENTS = [
    {
        "snippet": {
            "topLevelComment": {
                "id": "yt-1",
                "snippet": {
                    "textOriginal": "Loved the visuals and soundtrack; ending felt rushed.",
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
                "id": "yt-2",
                "snippet": {
                    "textOriginal": "The action scenes are amazing and the cast is fantastic.",
                    "authorDisplayName": "yt-two",
                    "publishedAt": "2024-03-06T00:00:00Z",
                    "likeCount": 9,
                },
            }
        }
    },
]

GEMINI_ANALYSIS = {
    "overall_sentiment": "mixed",
    "audience_consensus": "Görsellik ve müzik övülüyor; tempo ve karakter gelişimi tartışmalı.",
    "spoiler_free_summary": "Görsel olarak güçlü, temposu tartışmalı bir film.",
    "spoiler_section": {
        "summary": "Final ve karakter yazımı izleyiciyi bölüyor.",
        "details": ["Final tercihi", "Karakter yazımı"],
    },
    "who_should_watch": ["Görsel deneyim arayanlar"],
    "who_should_skip": ["Yavaş tempodan hoşlanmayanlar"],
    "comment_sentiments": [
        {"url": "https://www.themoviedb.org/review/1", "sentiment": "positive"},
        {"url": "https://www.themoviedb.org/review/2", "sentiment": "neutral"},
        {"url": "https://trakt.tv/comments/1", "sentiment": "positive"},
        {"url": "https://trakt.tv/comments/2", "sentiment": "negative"},
        {
            "url": "https://www.youtube.com/watch?v=abc&lc=yt-1",
            "sentiment": "neutral",
        },
        {
            "url": "https://www.youtube.com/watch?v=abc&lc=yt-2",
            "sentiment": "negative",
        },
    ],
    "praised_aspects": [
        {
            "topic": "Görsellik",
            "summary": "Sinematografi ve ses tasarımı sıkça övülüyor.",
            "source_urls": [
                "https://www.themoviedb.org/review/1",
                "https://trakt.tv/comments/1",
            ],
        }
    ],
    "criticized_aspects": [
        {
            "topic": "Tempo",
            "summary": "İkinci yarıdaki tempo eleştiriliyor.",
            "source_urls": ["https://www.youtube.com/watch?v=abc&lc=yt-1"],
        }
    ],
    "data_quality": {"sufficient": True, "limitations": []},
    "sources": [
        {"platform": "tmdb", "url": "https://www.themoviedb.org/review/1", "title": "TMDB"},
        {"platform": "trakt", "url": "https://trakt.tv/comments/1", "title": "Trakt"},
        {
            "platform": "youtube",
            "url": "https://www.youtube.com/watch?v=abc&lc=yt-1",
            "title": "YouTube",
        },
    ],
}


@pytest.mark.asyncio
async def test_analyze_uses_sources_cache_and_source_validation() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        calls.append(path)
        if path == "/3/search/movie":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 693134,
                            "title": "Dune: Part Two",
                            "release_date": "2024-03-01",
                            "poster_path": "/poster.jpg",
                        }
                    ]
                },
            )
        if path == "/3/movie/693134":
            return httpx.Response(
                200,
                json={
                    "id": 693134,
                    "title": "Dune: Part Two",
                    "release_date": "2024-03-01",
                    "poster_path": "/poster.jpg",
                },
            )
        if path == "/3/movie/693134/reviews":
            return httpx.Response(200, json={"results": TMDB_REVIEWS})
        if path == "/search/tmdb/693134":
            return httpx.Response(200, json=[{"movie": {"ids": {"trakt": 42}}}])
        if path == "/movies/42/comments":
            return httpx.Response(200, json=TRAKT_COMMENTS)
        if path == "/youtube/v3/search":
            return httpx.Response(200, json={"items": [{"id": {"videoId": "abc"}}]})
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
                        "promptTokenCount": 300,
                        "candidatesTokenCount": 120,
                        "totalTokenCount": 420,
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
        admin_token="secret",
    )
    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_http_client] = override_http
    app.dependency_overrides[get_settings] = lambda: settings

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        search = await client.get(
            "/api/search",
            params={"category": "movie", "q": "Dune", "year": 2024},
        )
        first = await client.post(
            "/api/analyses",
            json={"category": "movie", "external_id": "693134", "language": "tr"},
        )
        calls_after_first = len(calls)
        second = await client.post(
            "/api/analyses",
            json={"category": "movie", "external_id": "693134", "language": "tr"},
        )
        result = await client.get(f"/api/analyses/{first.json()['analysis_id']}")
        history = await client.get("/api/analyses")
        usage = await client.get(
            "/api/admin/usage", headers={"X-Admin-Token": "secret"}
        )
        unauthorized = await client.get("/api/admin/usage")
        analysis_feedback_up = await client.post(
            "/api/analysis-feedback",
            json={
                "analysis_id": first.json()["analysis_id"],
                "visitor_id": "test-visitor-1",
                "vote": "up",
            },
        )
        analysis_feedback_down = await client.post(
            "/api/analysis-feedback",
            json={
                "analysis_id": first.json()["analysis_id"],
                "visitor_id": "test-visitor-1",
                "vote": "down",
            },
        )
        analysis_feedback_counts = await client.get(
            f"/api/analysis-feedback/{first.json()['analysis_id']}"
        )

    app.dependency_overrides.clear()
    await engine.dispose()

    assert first.status_code == 200, first.text
    body = first.json()
    assert body["cached"] is False
    assert body["result"]["overall_sentiment"] == "mixed"
    assert body["result"]["praised_aspects"][0]["source_urls"] == [
        "https://www.themoviedb.org/review/1",
        "https://trakt.tv/comments/1",
    ]

    assert search.status_code == 200, search.text
    assert search.json()[0]["title"] == "Dune: Part Two"

    assert result.status_code == 200, result.text
    assert result.json()["result"]["overall_sentiment"] == "mixed"
    assert history.status_code == 200, history.text
    assert history.json()[0]["title"] == "Dune: Part Two"

    assert second.status_code == 200, second.text
    assert second.json()["cached"] is True
    assert len(calls) == calls_after_first

    assert usage.status_code == 200, usage.text
    assert usage.json()["analyses"] == 1
    assert usage.json()["tokens"] == 420
    assert unauthorized.status_code == 401

    assert analysis_feedback_up.status_code == 200, analysis_feedback_up.text
    assert analysis_feedback_up.json() == {"up": 1, "down": 0}
    assert analysis_feedback_down.status_code == 200, analysis_feedback_down.text
    assert analysis_feedback_down.json() == {"up": 0, "down": 1}
    assert analysis_feedback_counts.status_code == 200, analysis_feedback_counts.text
    assert analysis_feedback_counts.json() == {"up": 0, "down": 1}
