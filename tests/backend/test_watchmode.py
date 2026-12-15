from __future__ import annotations

import httpx
import pytest

from src.backend.app.config import Settings
from src.backend.app.integrations.watchmode import WatchmodeClient


@pytest.mark.asyncio
async def test_watchmode_sources_are_region_filtered() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v1/search/":
            assert request.url.params["search_field"] == "tmdb_movie_id"
            return httpx.Response(
                200,
                json={"title_results": [{"id": 42, "name": "The Matrix"}]},
            )
        if request.url.path == "/v1/title/42/sources/":
            assert request.url.params["regions"] == "TR"
            return httpx.Response(
                200,
                json=[
                    {
                        "name": "Netflix",
                        "type": "sub",
                        "region": "TR",
                        "web_url": "https://www.netflix.com/title/1",
                    },
                    {
                        "name": "Prime Video",
                        "type": "sub",
                        "region": "TR",
                        "web_url": "https://app.primevideo.com/detail?gti=1",
                    },
                    {
                        "name": "Hulu",
                        "type": "sub",
                        "region": "US",
                        "web_url": "https://www.hulu.com/movie/1",
                    },
                ],
            )
        return httpx.Response(404)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        client = WatchmodeClient(
            http,
            Settings(_env_file=None, watchmode_api_key="test"),
        )
        sources = await client.sources("movie", 603, "TR")

    assert [(source.name, source.url) for source in sources] == [
        ("Netflix", "https://www.netflix.com/title/1"),
        ("Prime Video", "https://app.primevideo.com/detail?gti=1"),
    ]


@pytest.mark.asyncio
async def test_watchmode_without_key_returns_empty() -> None:
    async with httpx.AsyncClient() as http:
        client = WatchmodeClient(http, Settings(_env_file=None))
        assert await client.sources("movie", 603, "TR") == []
