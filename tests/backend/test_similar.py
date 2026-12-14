from __future__ import annotations

import json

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

    assert len(similar) == 7
    assert [item.title for item in similar[:2]] == ["Arrival", "Interstellar"]
    assert similar[0].image_url.endswith("/329865.jpg")
    assert similar[0].reason == "Benzer ton"


@pytest.mark.asyncio
async def test_similar_media_resolves_game_titles() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/api.php"):
            return httpx.Response(
                200,
                json={
                    "374320": {
                        "appid": 374320,
                        "name": "Dark Souls III",
                        "developer": "FromSoftware, Inc.",
                        "publisher": "Bandai Namco",
                        "positive": 1000,
                        "ccu": 100,
                    },
                    "292030": {
                        "appid": 292030,
                        "name": "The Witcher 3",
                        "developer": "CD PROJEKT RED",
                        "publisher": "CD PROJEKT RED",
                        "positive": 900,
                        "ccu": 90,
                    },
                    "1091500": {
                        "appid": 1091500,
                        "name": "Cyberpunk 2077",
                        "developer": "CD PROJEKT RED",
                        "publisher": "CD PROJEKT RED",
                        "positive": 800,
                        "ccu": 80,
                    },
                },
            )
        if request.url.path.endswith("/GetItems/v1/"):
            payload = json.loads(request.url.params["input_json"])
            items = []
            for row in payload["ids"]:
                app_id = row["appid"]
                names = {
                    374320: "Dark Souls III",
                    292030: "The Witcher 3",
                    1091500: "Cyberpunk 2077",
                }
                items.append(
                    {
                        "appid": app_id,
                        "item_type": 0,
                        "name": names[app_id],
                        "assets": {
                            "asset_url_format": (
                                f"steam/apps/{app_id}/${{FILENAME}}?t=1"
                            ),
                            "header": f"{app_id}.jpg",
                        },
                        "release": {"steam_release_date": 1645747200},
                        "basic_info": {
                            "developers": [{"name": "Studio"}],
                            "publishers": [{"name": "Publisher"}],
                        },
                    }
                )
            return httpx.Response(
                200, json={"response": {"store_items": items}}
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
    assert "374320.jpg" in similar[0].image_url