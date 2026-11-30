from __future__ import annotations

import httpx
import pytest

from src.backend.app.config import Settings
from src.backend.app.integrations.tmdb import TMDBClient
from src.backend.app.integrations.trakt import TraktClient
from src.backend.app.integrations.youtube import YouTubeClient


def make_http(handler):
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


@pytest.mark.asyncio
async def test_tmdb_search_and_reviews() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/search/movie"):
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 693134,
                            "title": "Dune: Part Two",
                            "release_date": "2024-03-01",
                        }
                    ]
                },
            )
        if request.url.path.endswith("/movie/693134/reviews"):
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "author": "viewer",
                            "content": "<p>Great visuals, weak pacing.</p>",
                            "created_at": "2024-03-02T00:00:00Z",
                            "url": "https://www.themoviedb.org/review/1",
                        }
                    ]
                },
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        client = TMDBClient(http, Settings(tmdb_read_token="test"))
        movie = await client.search_movie("Dune: Part Two", 2024)
        reviews = await client.reviews(movie.tmdb_id)

    assert movie.tmdb_id == 693134
    assert reviews[0].text == "Great visuals, weak pacing."
    assert reviews[0].source == "tmdb"


@pytest.mark.asyncio
async def test_trakt_comments() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/search/tmdb/693134":
            return httpx.Response(200, json=[{"movie": {"ids": {"trakt": 42}}}])
        if request.url.path == "/movies/42/comments":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": 7,
                        "comment": "The sound design was incredible.",
                        "likes": 12,
                        "user": {"username": "trakt-user"},
                        "created_at": "2024-03-03T00:00:00Z",
                    }
                ],
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        client = TraktClient(http, Settings(trakt_client_id="test"))
        comments = await client.comments_for_tmdb(693134)

    assert comments[0].source == "trakt"
    assert comments[0].likes == 12
    assert comments[0].url == "https://trakt.tv/comments/7"


@pytest.mark.asyncio
async def test_youtube_comments_respects_total_cap() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/search"):
            return httpx.Response(
                200,
                json={"items": [{"id": {"videoId": f"v{i}"}} for i in range(5)]},
            )
        if request.url.path.endswith("/commentThreads"):
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "snippet": {
                                "topLevelComment": {
                                    "id": f"{request.url.params['videoId']}-c{j}",
                                    "snippet": {
                                        "textOriginal": f"Comment {j}",
                                        "authorDisplayName": "viewer",
                                        "publishedAt": "2024-03-04T00:00:00Z",
                                        "likeCount": 1,
                                    },
                                }
                            }
                        }
                        for j in range(20)
                    ]
                },
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        client = YouTubeClient(http, Settings(youtube_api_key="test"))
        comments = await client.comments_for_title("Dune", 2024, per_source=30)

    assert len(comments) == 30


@pytest.mark.asyncio
async def test_youtube_comments() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/search"):
            return httpx.Response(
                200,
                json={"items": [{"id": {"videoId": "abc123"}}]},
            )
        if request.url.path.endswith("/commentThreads"):
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "snippet": {
                                "topLevelComment": {
                                    "id": "comment-1",
                                    "snippet": {
                                        "textOriginal": "Loved the cinematography.",
                                        "authorDisplayName": "viewer",
                                        "publishedAt": "2024-03-04T00:00:00Z",
                                        "likeCount": 5,
                                    },
                                }
                            }
                        }
                    ]
                },
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        client = YouTubeClient(http, Settings(youtube_api_key="test"))
        comments = await client.comments_for_title("Dune: Part Two", 2024)

    assert comments[0].source == "youtube"
    assert comments[0].url == "https://www.youtube.com/watch?v=abc123&lc=comment-1"


@pytest.mark.asyncio
async def test_tmdb_search_ranks_by_vote_count() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "results": [
                    {
                        "id": 1,
                        "title": "Low",
                        "release_date": "2024-01-01",
                        "vote_count": 5,
                        "popularity": 100,
                    },
                    {
                        "id": 2,
                        "title": "High",
                        "release_date": "2024-01-02",
                        "vote_count": 5000,
                        "popularity": 10,
                    },
                ]
            },
        )

    async with make_http(handler) as http:
        client = TMDBClient(http, Settings(tmdb_read_token="test"))
        movies = await client.search_movies("test")

    assert [movie.tmdb_id for movie in movies] == [2, 1]

