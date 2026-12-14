from __future__ import annotations

import json

import httpx
import pytest

from src.backend.app.config import Settings
from src.backend.app.integrations.steam import SteamClient


@pytest.mark.asyncio
async def test_search_games_uses_steamspy_company_index() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/api.php":
            return httpx.Response(
                200,
                json={
                    "1245620": {
                        "appid": 1245620,
                        "name": "ELDEN RING",
                        "developer": "FromSoftware, Inc.",
                        "publisher": "Bandai Namco Entertainment",
                        "positive": 1000,
                        "ccu": 100,
                    },
                    "999": {
                        "appid": 999,
                        "name": "Unrelated Game",
                        "developer": "Unrelated Studio",
                        "publisher": "Publisher",
                        "positive": 10,
                        "ccu": 1,
                    },
                },
            )
        if path == "/IStoreBrowseService/GetItems/v1/":
            payload = json.loads(request.url.params["input_json"])
            app_id = payload["ids"][0]["appid"]
            return httpx.Response(
                200,
                json={
                    "response": {
                        "store_items": [
                            {
                                "appid": app_id,
                                "item_type": 0,
                                "name": "ELDEN RING"
                                if app_id == 1245620
                                else "Unrelated Game",
                                "assets": {
                                    "asset_url_format": (
                                        f"steam/apps/{app_id}/${{FILENAME}}?t=1"
                                    ),
                                    "header": "header.jpg",
                                },
                                "release": {"steam_release_date": 1645747200},
                                "basic_info": {
                                    "developers": [
                                        {
                                            "name": "FromSoftware, Inc."
                                            if app_id == 1245620
                                            else "Unrelated Studio"
                                        }
                                    ],
                                    "publishers": [{"name": "Publisher"}],
                                },
                            }
                        ]
                    }
                },
            )
        return httpx.Response(404, json={"error": path})

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(transport=transport) as http:
        steam = SteamClient(http, Settings(_env_file=None))
        games = await steam.search_games("FromSoftware", limit=5)

    assert [(game.external_id, game.title) for game in games] == [
        ("1245620", "ELDEN RING")
    ]


def test_index_match_score_prefers_title_and_company() -> None:
    assert SteamClient._index_match_score(
        {"name": "ELDEN RING", "developer": "FromSoftware, Inc."},
        "fromsoftware",
    )
    assert not SteamClient._index_match_score(
        {"name": "Unrelated Game", "developer": "Unrelated Studio"},
        "fromsoftware",
    )


@pytest.mark.asyncio
async def test_store_browse_retries_503() -> None:
    calls = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        if calls < 3:
            return httpx.Response(503, text="temporary")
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
                        }
                    ]
                }
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        steam = SteamClient(http, Settings(_env_file=None))
        details = await steam._details(1245620)

    assert calls == 3
    assert details["name"] == "ELDEN RING"
