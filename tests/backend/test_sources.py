from __future__ import annotations

import json

import httpx
import pytest

from src.backend.app.config import Settings
from src.backend.app.integrations.steam import SteamClient, SteamError
from src.backend.app.integrations.tmdb import TMDBClient
from src.backend.app.integrations.trakt import TraktClient
from src.backend.app.integrations.youtube import YouTubeClient


def make_http(handler):
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


@pytest.mark.asyncio
async def test_tmdb_movie_search_and_reviews() -> None:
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
                            "poster_path": "/poster.jpg",
                            "vote_count": 5000,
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
        movies = await client.search("movie", "Dune: Part Two", 2024)
        reviews = await client.reviews("movie", int(movies[0].external_id))

    assert movies[0].external_id == "693134"
    assert movies[0].category == "movie"
    assert movies[0].image_url == "https://image.tmdb.org/t/p/w500/poster.jpg"
    assert reviews[0].text == "Great visuals, weak pacing."
    assert reviews[0].source == "tmdb"


@pytest.mark.asyncio
async def test_tmdb_series_search_and_reviews() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/search/tv"):
            assert request.url.params["first_air_date_year"] == "2008"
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
        if request.url.path.endswith("/tv/1396/reviews"):
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "author": "viewer",
                            "content": "A slow start that becomes unforgettable.",
                            "url": "https://www.themoviedb.org/review/2",
                        }
                    ]
                },
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        client = TMDBClient(http, Settings(tmdb_read_token="test"))
        series = await client.search("series", "Breaking Bad", 2008)
        reviews = await client.reviews("series", 1396)

    assert series[0].external_id == "1396"
    assert series[0].category == "series"
    assert series[0].title == "Breaking Bad"
    assert reviews[0].url == "https://www.themoviedb.org/review/2"


@pytest.mark.asyncio
async def test_trakt_movie_and_show_comments() -> None:
    requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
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
        if request.url.path == "/search/tmdb/1396":
            return httpx.Response(200, json=[{"show": {"ids": {"trakt": 1388}}}])
        if request.url.path == "/shows/1388/comments":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": 8,
                        "comment": "The character arcs are exceptional.",
                        "likes": 30,
                        "user": {"username": "show-user"},
                    }
                ],
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        client = TraktClient(http, Settings(trakt_client_id="test"))
        movie_comments = await client.comments_for_tmdb(693134)
        show_comments = await client.comments_for_tmdb(1396, "series")

    assert movie_comments[0].url == "https://trakt.tv/comments/7"
    assert show_comments[0].source == "trakt"
    assert show_comments[0].likes == 30
    assert any("type=show" in str(request.url) for request in requests)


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
async def test_youtube_comments_include_category_in_query() -> None:
    queries: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/search"):
            queries.append(request.url.params["q"])
            return httpx.Response(200, json={"items": [{"id": {"videoId": "abc123"}}]})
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
        comments = await client.comments_for_title(
            "Breaking Bad", 2008, category="series"
        )

    assert "TV series" in queries[0]
    assert comments[0].source == "youtube"
    assert comments[0].url == "https://www.youtube.com/watch?v=abc123&lc=comment-1"


@pytest.mark.asyncio
async def test_steam_search_details_and_reviews() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        if request.url.path.endswith("/api.php"):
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
                    }
                },
            )
        if request.url.path.endswith("/GetItems/v1/"):
            return httpx.Response(200, json={"response": {"store_items": [
                {
                    "appid": 1245620,
                    "item_type": 0,
                    "name": "ELDEN RING",
                    "assets": {
                        "asset_url_format": "steam/apps/1245620/${FILENAME}?t=1",
                        "header": "header.jpg",
                    },
                    "release": {"steam_release_date": 1645747200},
                    "basic_info": {
                        "short_description": "A vast action RPG.",
                        "developers": [{"name": "FromSoftware, Inc."}],
                        "publishers": [{"name": "Bandai Namco Entertainment"}],
                    },
                    "platforms": {"windows": True},
                }
            ]}})
        if request.url.path.endswith("/GetAppReviews/v1/"):
            payload = json.loads(request.url.params["input_json"])
            assert payload["appid"] == 1245620
            assert payload["languages"] == ["all"]
            return httpx.Response(
                200,
                json={
                    "response": {
                        "reviews": [
                            {
                                "author": {"steamid": "76561198000000000"},
                                "review": "Combat is challenging and the world is huge.",
                                "timestamp_created": 1710000000,
                                "voted_up": True,
                                "votes_up": 21,
                            },
                            {
                                "author": {"steamid": "76561198000000001"},
                                "review": "Performance issues on my PC.",
                                "timestamp_created": 1710000100,
                                "votes_up": 4,
                            },
                        ]
                    }
                },
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        client = SteamClient(http, Settings())
        games = await client.search_games("Elden Ring")
        game = await client.get_game(1245620)
        comments = await client.reviews(1245620, limit=10)

    assert games[0].external_id == "1245620"
    assert games[0].category == "game"
    assert game.release_date == "2022"
    assert len(comments) == 2
    assert comments[0].source == "steam"
    assert comments[0].url == (
        "https://steamcommunity.com/profiles/76561198000000000/recommended/1245620/"
    )
    assert comments[0].likes == 21
    assert calls.count("/IUserReviewsService/GetAppReviews/v1/") == 1


@pytest.mark.asyncio
async def test_steam_reviews_rate_limit_is_reported() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429)

    async with make_http(handler) as http:
        client = SteamClient(http, Settings())
        with pytest.raises(SteamError):
            await client.reviews(1245620)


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
        movies = await client.search("movie", "test")

    assert [movie.external_id for movie in movies] == ["2", "1"]


@pytest.mark.asyncio
async def test_catalog_adapters_return_images_and_dedupe_games() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/movie/popular"):
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 1,
                            "title": "Popular Movie",
                            "release_date": "2024-01-01",
                            "poster_path": "/movie.jpg",
                        }
                    ]
                },
            )
        if request.url.path.endswith("/tv/popular"):
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 2,
                            "name": "Popular Series",
                            "first_air_date": "2023-01-01",
                            "poster_path": "/series.jpg",
                        }
                    ]
                },
            )
        if request.url.path.endswith("/api.php"):
            return httpx.Response(
                200,
                json={
                    "10": {
                        "appid": 10,
                        "name": "Featured Game",
                        "positive": 100,
                        "ccu": 10,
                    },
                    "11": {
                        "appid": 11,
                        "name": "Second Game",
                        "positive": 90,
                        "ccu": 9,
                    },
                },
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        tmdb = TMDBClient(http, Settings(tmdb_read_token="test"))
        steam = SteamClient(http, Settings())
        movies = await tmdb.popular("movie")
        series = await tmdb.popular("series")
        games = await steam.featured_games(limit=5)

    assert movies[0].image_url == "https://image.tmdb.org/t/p/w500/movie.jpg"
    assert series[0].category == "series"
    assert [game.external_id for game in games] == ["10", "11"]
    assert games[0].image_url.endswith("/steam/apps/10/header.jpg")


@pytest.mark.asyncio
async def test_future_tmdb_and_steam_items_are_hidden() -> None:
    def tmdb_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "results": [
                    {
                        "id": 1,
                        "title": "Future Film",
                        "release_date": "2999-01-01",
                    },
                    {
                        "id": 2,
                        "title": "Released Film",
                        "release_date": "2020-01-01",
                    },
                ]
            },
        )

    async with make_http(tmdb_handler) as http:
        tmdb = TMDBClient(http, Settings(tmdb_read_token="test"))
        movies = await tmdb.search("movie", "test")

    assert [movie.title for movie in movies] == ["Released Film"]

    def steam_handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/api.php"):
            return httpx.Response(
                200,
                json={
                    "99": {
                        "appid": 99,
                        "name": "Coming Soon Game",
                        "developer": "Studio",
                        "publisher": "Publisher",
                        "positive": 1,
                        "ccu": 1,
                    }
                },
            )
        if request.url.path.endswith("/GetItems/v1/"):
            return httpx.Response(
                200,
                json={
                    "response": {
                        "store_items": [
                            {
                                "appid": 99,
                                "item_type": 0,
                                "name": "Coming Soon Game",
                                "release": {"steam_release_date": 4102444800},
                                "basic_info": {
                                    "developers": [{"name": "Studio"}],
                                    "publishers": [{"name": "Publisher"}],
                                },
                            }
                        ]
                    }
                },
            )
        return httpx.Response(404)

    async with make_http(steam_handler) as http:
        steam = SteamClient(http, Settings())
        games = await steam.search_games("Coming Soon")

    assert games == []


@pytest.mark.asyncio
async def test_cheapshark_catalog_filters_hardware_future_and_dlc() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json=[
                {
                    "title": "Released Game",
                    "steamAppID": "10",
                    "releaseDate": 1577836800,
                    "thumb": "https://cdn.example/released.jpg",
                },
                {
                    "title": "Steam Deck",
                    "steamAppID": "20",
                    "releaseDate": 1577836800,
                    "thumb": "https://cdn.example/deck.jpg",
                },
                {
                    "title": "Future Game",
                    "steamAppID": "30",
                    "releaseDate": 4102444800,
                    "thumb": "https://cdn.example/future.jpg",
                },
                {
                    "title": "Game Soundtrack",
                    "steamAppID": "40",
                    "releaseDate": 1577836800,
                    "thumb": "https://cdn.example/ost.jpg",
                },
            ],
        )

    async with make_http(handler) as http:
        steam = SteamClient(http, Settings())
        games = await steam.catalog_page(6, 30)

    assert [game.external_id for game in games] == ["10"]
    assert games[0].release_date == "2020-01-01"


@pytest.mark.asyncio
async def test_tmdb_facts_include_genre_age_runtime_and_providers() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/3/movie/693134":
            return httpx.Response(
                200,
                json={
                    "id": 693134,
                    "genres": [{"name": "Science Fiction"}, {"name": "Adventure"}],
                    "runtime": 167,
                },
            )
        if request.url.path == "/3/movie/693134/release_dates":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "iso_3166_1": "TR",
                            "release_dates": [
                                {
                                    "certification": "13+",
                                    "descriptors": [],
                                }
                            ],
                        },
                        {
                            "iso_3166_1": "DE",
                            "release_dates": [
                                {
                                    "certification": "12",
                                    "descriptors": ["Violence", "Threat"],
                                }
                            ],
                        },
                    ]
                },
            )
        if request.url.path == "/3/movie/693134/watch/providers":
            return httpx.Response(
                200,
                json={
                    "results": {
                        "TR": {
                            "flatrate": [
                                {"provider_name": "Netflix"},
                                {"provider_name": "Prime Video"},
                            ]
                        }
                    }
                },
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        client = TMDBClient(http, Settings(tmdb_read_token="test"))
        facts = await client.facts("movie", 693134)

    assert facts.genres == ["Science Fiction", "Adventure"]
    assert facts.age_rating == "13+"
    assert "Violence" in facts.age_reasons
    assert facts.runtime_minutes == 167
    assert facts.streaming_services == ["Netflix", "Prime Video"]


@pytest.mark.asyncio
async def test_steam_facts_include_age_reasons_and_steam() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "response": {
                    "store_items": [
                        {
                            "appid": 1245620,
                            "item_type": 0,
                            "name": "ELDEN RING",
                            "basic_info": {
                                "developers": [{"name": "FromSoftware, Inc."}],
                                "publishers": [{"name": "Bandai Namco"}],
                            },
                            "game_rating": {
                                "agency": 2,
                                "rating": "16",
                                "required_age": 16,
                                "descriptors": [
                                    "Violence",
                                    "In-Game Purchases",
                                ],
                            },
                        }
                    ]
                }
            },
        )

    async with make_http(handler) as http:
        client = SteamClient(http, Settings())
        facts = await client.facts(1245620)

    assert facts.age_rating == "16+"
    assert "Violence" in facts.age_reasons
    assert "In-Game Purchases" in facts.age_reasons
    assert facts.streaming_services == ["Steam"]


@pytest.mark.asyncio
async def test_tmdb_facts_respects_selected_region_and_localized_age_fallback() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/3/movie/155":
            return httpx.Response(
                200,
                json={"genres": [{"name": "Action"}], "runtime": 152},
            )
        if request.url.path == "/3/movie/155/release_dates":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "iso_3166_1": "TR",
                            "release_dates": [{"certification": "13+", "descriptors": []}],
                        },
                        {
                            "iso_3166_1": "DE",
                            "release_dates": [{"certification": "16", "descriptors": []}],
                        },
                    ]
                },
            )
        if request.url.path == "/3/movie/155/watch/providers":
            return httpx.Response(
                200,
                json={
                    "results": {
                        "TR": {"flatrate": [{"provider_name": "BluTV"}]},
                        "DE": {"flatrate": [{"provider_name": "WOW"}]},
                    }
                },
            )
        return httpx.Response(404)

    async with make_http(handler) as http:
        client = TMDBClient(http, Settings(tmdb_read_token="test"))
        facts = await client.facts("movie", 155, region="DE", language="en")

    assert facts.age_rating == "16+"
    assert facts.streaming_services == ["WOW"]
    assert facts.age_reasons == ["May contain violence, fear, or mature themes."]
