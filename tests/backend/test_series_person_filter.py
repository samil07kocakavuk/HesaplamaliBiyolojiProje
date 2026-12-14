from __future__ import annotations

import httpx
import pytest

from src.backend.app.config import Settings
from src.backend.app.discovery import _fetch_tmdb_discover_page
from src.backend.app.integrations.tmdb import TMDBClient


@pytest.mark.asyncio
async def test_series_person_credits_respect_filters() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/3/person/66633/tv_credits"
        return httpx.Response(
            200,
            json={
                "cast": [
                    {
                        "id": 1,
                        "name": "Old Drama",
                        "first_air_date": "2008-01-20",
                        "genre_ids": [18],
                        "vote_average": 9.0,
                        "vote_count": 100,
                        "popularity": 10,
                    },
                    {
                        "id": 2,
                        "name": "New Comedy",
                        "first_air_date": "2020-01-20",
                        "genre_ids": [35],
                        "vote_average": 9.0,
                        "vote_count": 100,
                        "popularity": 10,
                    },
                    {
                        "id": 3,
                        "name": "New Drama",
                        "first_air_date": "2021-01-20",
                        "genre_ids": [18],
                        "vote_average": 8.5,
                        "vote_count": 50,
                        "popularity": 5,
                    },
                ],
                "crew": [],
            },
        )

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(transport=transport) as http:
        tmdb = TMDBClient(
            http,
            Settings(_env_file=None, tmdb_read_token="test"),
        )
        items = await _fetch_tmdb_discover_page(
            tmdb,
            "series",
            1,
            language="tr",
            region="TR",
            shelf="",
            genre="18",
            year_from=2010,
            year_to=None,
            sort_by="newest",
            provider="",
            min_rating=8.0,
            person_id="66633",
        )

    assert [(item.external_id, item.title) for item in items] == [
        ("3", "New Drama")
    ]
