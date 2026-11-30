from __future__ import annotations

import httpx
import pytest

from src.backend.app.analysis import (
    Analysis,
    DataQuality,
    SentimentBreakdown,
    SimilarTitle,
    SpoilerSection,
    TasteGuidance,
)
from src.backend.app.api import _resolve_similar
from src.backend.app.config import Settings
from src.backend.app.integrations.steam import SteamClient
from src.backend.app.integrations.tmdb import TMDBClient
from src.backend.app.models import Media


def make_analysis(liked: list[str]) -> Analysis:
    return Analysis(
        overall_sentiment="mixed",
        verdict="maybe",
        verdict_reason="Mixed audience response.",
        audience_consensus="Audience consensus.",
        spoiler_free_summary="Spoiler-free summary.",
        spoiler_section=SpoilerSection(summary="Spoiler summary.", details=[]),
        sentiment_breakdown=SentimentBreakdown(
            positive=1, neutral=0, negative=0, total=1, coverage=1.0
        ),
        taste_guidance=TasteGuidance(
            if_you_liked=[
                SimilarTitle(title=title, reason="Benzer ton") for title in liked
            ]
        ),
        data_quality=DataQuality(sufficient=True, limitations=[]),
    )


@pytest.mark.asyncio
async def test_similar_media_resolves_movie_titles_and_recommendations() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/3/search/movie":
            query = request.url.params["query"]
            ids = {"Arrival": 329865, "Interstellar": 157336}
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": ids[query],
                            "title": query,
                            "release_date": "2016-11-11",
                            "poster_path": f"/{ids[query]}.jpg",
                        }
                    ]
                },
            )
        if request.url.path == "/3/movie/603/recommendations":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": index,
                            "title": f"Recommendation {index}",
                            "release_date": "2020-01-01",
                            "poster_path": f"/{index}.jpg",
                        }
                        for index in range(1, 6)
                    ]
                },
            )
        return httpx.Response(404)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        tmdb = TMDBClient(http, Settings(tmdb_read_token="test"))
        steam = SteamClient(http, Settings())
        media = Media(
            source="tmdb",
            external_id="603",
            category="movie",
            title="The Matrix",
            release_date="1999-03-31",
        )
        similar = await _resolve_similar(
            tmdb, steam, media, make_analysis(["Arrival", "Interstellar"])
        )

    assert len(similar) == 5
    assert [item.title for item in similar[:2]] == ["Arrival", "Interstellar"]
    assert similar[0].image_url.endswith("/329865.jpg")
    assert similar[0].reason == "Benzer ton"


@pytest.mark.asyncio
async def test_similar_media_resolves_game_titles() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/storesearch/"):
            term = request.url.params["term"]
            app_id = {
                "Dark Souls III": 374320,
                "The Witcher 3": 292030,
                "Cyberpunk 2077": 1091500,
            }[term]
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "type": "app",
                            "id": app_id,
                            "name": term,
                            "tiny_image": "https://cdn.example/tiny.jpg",
                        }
                    ]
                },
            )
        if request.url.path.endswith("/appdetails"):
            app_id = request.url.params["appids"]
            return httpx.Response(
                200,
                json={
                    app_id: {
                        "success": True,
                        "data": {
                            "type": "game",
                            "name": f"Game {app_id}",
                            "release_date": {"date": "2015"},
                            "header_image": f"https://cdn.example/{app_id}.jpg",
                        },
                    }
                },
            )
        return httpx.Response(404)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        tmdb = TMDBClient(http, Settings(tmdb_read_token="test"))
        steam = SteamClient(http, Settings())
        media = Media(
            source="steam",
            external_id="1245620",
            category="game",
            title="ELDEN RING",
            release_date="2022",
        )
        similar = await _resolve_similar(
            steam=steam,
            tmdb=tmdb,
            media=media,
            analysis=make_analysis(
                ["Dark Souls III", "The Witcher 3", "Cyberpunk 2077"]
            ),
        )

    assert len(similar) == 3
    assert [item.external_id for item in similar] == ["374320", "292030", "1091500"]
    assert all(item.category == "game" for item in similar)
    assert similar[0].image_url.endswith("/374320.jpg")
