from __future__ import annotations

import json

import httpx
import pytest

from src.backend.app.analysis import AnalysisError, build_prompt, summarize, validate_analysis
from src.backend.app.config import Settings
from src.backend.app.models import Comment, Media

MOVIE = Media(
    source="tmdb",
    external_id="1",
    category="movie",
    title="Dune: Part Two",
    release_date="2024-03-01",
)
COMMENTS = [
    Comment(
        source="trakt",
        text="The visuals and sound design are incredible, but the pacing drags.",
        url="https://trakt.tv/comments/1",
    ),
    Comment(
        source="youtube",
        text="Loved the cinematography; the ending felt rushed.",
        url="https://www.youtube.com/watch?v=x&lc=1",
    ),
]


def test_build_prompt_contains_media_and_comments() -> None:
    prompt = build_prompt(MOVIE, COMMENTS, "Turkish")

    assert "Dune: Part Two" in prompt
    assert "https://trakt.tv/comments/1" in prompt
    assert "Turkish" in prompt
    assert "taste_guidance" in prompt
    assert "rewatch_details" in prompt


def test_build_prompt_uses_game_context() -> None:
    game = Media(
        source="steam",
        external_id="1245620",
        category="game",
        title="ELDEN RING",
        release_date="2022",
    )

    prompt = build_prompt(game, COMMENTS, "Turkish")

    assert "video game" in prompt
    assert "gameplay" in prompt
    assert "players" in prompt


def test_validate_analysis_drops_invalid_urls() -> None:
    payload = {
        "overall_sentiment": "mixed",
        "audience_consensus": "Visuals are praised; pacing divides viewers.",
        "spoiler_free_summary": "A visually strong film with divided opinions on pacing.",
        "spoiler_section": {"summary": "The ending splits viewers.", "details": ["Ending debate"]},
        "who_should_watch": ["Viewers who value visuals"],
        "who_should_skip": ["Viewers who dislike slow pacing"],
        "comment_sentiments": [
            {"url": "https://trakt.tv/comments/1", "sentiment": "positive"},
            {"url": "https://www.youtube.com/watch?v=x&lc=1", "sentiment": "negative"},
        ],
        "praised_aspects": [
            {
                "topic": "Visuals",
                "summary": "Viewers praise the cinematography.",
                "source_urls": ["https://trakt.tv/comments/1", "https://fake.example/x"],
            }
        ],
        "criticized_aspects": [
            {
                "topic": "Pacing",
                "summary": "Some viewers find it slow.",
                "source_urls": ["https://fake.example/y"],
            }
        ],
        "data_quality": {"sufficient": True, "limitations": []},
        "sources": [
            {"platform": "trakt", "url": "https://trakt.tv/comments/1", "title": "Trakt"},
            {"platform": "web", "url": "https://fake.example/x", "title": "Fake"},
        ],
    }

    analysis, dropped = validate_analysis(payload, COMMENTS)

    assert analysis.praised_aspects[0].source_urls == ["https://trakt.tv/comments/1"]
    assert analysis.criticized_aspects == []
    assert len(analysis.sources) == 1
    assert dropped == 3


@pytest.mark.asyncio
async def test_summarize_parses_gemini_json() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": """{
                                      "overall_sentiment": "mixed",
                                      "audience_consensus": "Strong craft, divided on pacing.",
                                      "spoiler_free_summary": "Craft-focused; pacing divides.",
                                      "spoiler_section": {
                                        "summary": "The ending is debated.",
                                        "details": ["Ending"]
                                      },
                                      "who_should_watch": ["Visuals fans"],
                                      "who_should_skip": ["Pacing-sensitive viewers"],
                                      "comment_sentiments": [
                                        {
                                          "url": "https://trakt.tv/comments/1",
                                          "sentiment": "positive"
                                        },
                                        {
                                          "url": "https://www.youtube.com/watch?v=x&lc=1",
                                          "sentiment": "negative"
                                        }
                                      ],
                                      "praised_aspects": [
                                        {
                                          "topic": "Visuals",
                                          "summary": "Praised.",
                                          "source_urls": ["https://trakt.tv/comments/1"]
                                        }
                                      ],
                                      "criticized_aspects": [
                                        {
                                          "topic": "Pacing",
                                          "summary": "Criticized.",
                                          "source_urls": ["https://www.youtube.com/watch?v=x&lc=1"]
                                        }
                                      ],
                                      "data_quality": {"sufficient": true, "limitations": []},
                                      "sources": [
                                        {
                                          "platform": "trakt",
                                          "url": "https://trakt.tv/comments/1",
                                          "title": "Trakt"
                                        }
                                      ]
                                    }"""
                                }
                            ]
                        }
                    }
                ],
                "usageMetadata": {"promptTokenCount": 100, "candidatesTokenCount": 50},
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        analysis, usage = await summarize(
            http, Settings(gemini_api_key="test"), MOVIE, COMMENTS
        )

    assert analysis.overall_sentiment == "insufficient"
    assert analysis.verdict == "maybe"
    assert usage["promptTokenCount"] == 100


@pytest.mark.asyncio
async def test_summarize_falls_back_on_model_unavailable() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        if "primary" in request.url.path:
            return httpx.Response(503, json={"error": "unavailable"})
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": json.dumps(
                                        {
                                            "overall_sentiment": "mixed",
                                            "audience_consensus": "Fallback model works.",
                                            "spoiler_free_summary": "Fallback summary.",
                                            "spoiler_section": {
                                                "summary": "Fallback spoiler.",
                                                "details": ["Fallback detail"],
                                            },
                                            "who_should_watch": ["Anyone"],
                                            "who_should_skip": ["No one"],
                                            "comment_sentiments": [
                                                {
                                                    "url": "https://trakt.tv/comments/1",
                                                    "sentiment": "positive",
                                                },
                                                {
                                                    "url": "https://www.youtube.com/watch?v=x&lc=1",
                                                    "sentiment": "negative",
                                                },
                                            ],
                                            "praised_aspects": [
                                                {
                                                    "topic": "Visuals",
                                                    "summary": "Praised.",
                                                    "source_urls": [
                                                        "https://trakt.tv/comments/1"
                                                    ],
                                                }
                                            ],
                                            "criticized_aspects": [],
                                            "data_quality": {
                                                "sufficient": True,
                                                "limitations": [],
                                            },
                                            "sources": [
                                                {
                                                    "platform": "trakt",
                                                    "url": "https://trakt.tv/comments/1",
                                                    "title": "Trakt",
                                                }
                                            ],
                                        }
                                    )
                                }
                            ]
                        }
                    }
                ],
                "usageMetadata": {"totalTokenCount": 10},
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        analysis, usage = await summarize(
            http,
            Settings(
                gemini_api_key="test",
                gemini_model="primary",
                gemini_fallback_models="fallback",
            ),
            MOVIE,
            COMMENTS,
        )

    assert analysis.overall_sentiment == "insufficient"
    assert analysis.verdict == "maybe"
    assert usage["model_used"] == "fallback"
    assert len(calls) == 2


@pytest.mark.asyncio
async def test_summarize_raises_on_invalid_json() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "not-json"}]}}]},
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        with pytest.raises(AnalysisError):
            await summarize(http, Settings(gemini_api_key="test"), MOVIE, COMMENTS)


@pytest.mark.asyncio
async def test_summarize_retries_and_recovers_from_invalid_json() -> None:
    attempts = 0
    valid_payload = {
        "audience_consensus": "Recovered on retry.",
        "spoiler_free_summary": "Recovered spoiler-free summary.",
        "spoiler_section": {"summary": "Recovered spoiler.", "details": ["Detail"]},
        "who_should_watch": ["Fans"],
        "who_should_skip": ["Others"],
        "comment_sentiments": [
            {"url": "https://trakt.tv/comments/1", "sentiment": "positive"},
            {"url": "https://www.youtube.com/watch?v=x&lc=1", "sentiment": "negative"},
        ],
        "praised_aspects": [
            {
                "topic": "Visuals",
                "summary": "Praised.",
                "source_urls": ["https://trakt.tv/comments/1"],
            }
        ],
        "criticized_aspects": [],
        "data_quality": {"sufficient": True, "limitations": []},
        "sources": [
            {
                "platform": "trakt",
                "url": "https://trakt.tv/comments/1",
                "title": "Trakt",
            }
        ],
    }

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            text = '{"audience_consensus": "truncated...'
        else:
            text = f"Here is the JSON:\n{json.dumps(valid_payload)[:-1]},}}"
        return httpx.Response(
            200,
            json={
                "candidates": [{"content": {"parts": [{"text": text}]}}],
                "usageMetadata": {"totalTokenCount": 42},
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        analysis, usage = await summarize(
            http,
            Settings(
                gemini_api_key="test",
                gemini_model="primary",
                gemini_fallback_models="fallback",
            ),
            MOVIE,
            COMMENTS,
        )

    assert attempts == 2
    assert analysis.audience_consensus == "Recovered on retry."
    assert usage["model_used"] == "primary"


def _verdict_payload(labels: list[str]) -> tuple[dict, list[Comment]]:
    comments = [
        Comment(
            source="trakt",
            text=f"Comment number {index} with enough detail for analysis.",
            url=f"https://trakt.tv/comments/{index}",
        )
        for index in range(len(labels))
    ]
    payload = {
        "audience_consensus": "Audience consensus.",
        "spoiler_free_summary": "Spoiler-free summary.",
        "spoiler_section": {"summary": "Spoiler summary.", "details": []},
        "praised_aspects": [],
        "criticized_aspects": [],
        "who_should_watch": [],
        "who_should_skip": [],
        "comment_sentiments": [
            {"url": comment.url, "sentiment": label}
            for comment, label in zip(comments, labels, strict=True)
        ],
        "data_quality": {"sufficient": True, "limitations": []},
        "sources": [],
    }
    return payload, comments


@pytest.mark.parametrize(
    ("labels", "expected_verdict", "expected_sentiment"),
    [
        (["positive"] * 7 + ["neutral"] * 2 + ["negative"], "watch", "positive"),
        (["positive"] * 2 + ["neutral"] * 2 + ["negative"] * 6, "skip", "negative"),
        (["positive"] * 4 + ["neutral"] * 3 + ["negative"] * 3, "maybe", "mixed"),
    ],
)
def test_verdict_thresholds(
    labels: list[str], expected_verdict: str, expected_sentiment: str
) -> None:
    payload, comments = _verdict_payload(labels)
    analysis, _ = validate_analysis(payload, comments, language="Turkish")

    assert analysis.verdict == expected_verdict
    assert analysis.overall_sentiment == expected_sentiment


def test_game_analysis_accepts_steam_and_player_wording() -> None:
    comments = [
        Comment(
            source="steam",
            text=f"Game comment {index} with enough detail for analysis.",
            url=(
                "https://steamcommunity.com/profiles/"
                f"7656119800000000{index}/recommended/1245620/"
            ),
        )
        for index in range(5)
    ]
    payload = {
        "audience_consensus": "Players enjoy the combat and world design.",
        "spoiler_free_summary": "A challenging game with strong exploration.",
        "spoiler_section": {"summary": "The late-game areas are demanding.", "details": []},
        "praised_aspects": [],
        "criticized_aspects": [],
        "who_should_watch": ["Souls-like fans"],
        "who_should_skip": ["Players who want easy combat"],
        "comment_sentiments": [
            {"url": comment.url, "sentiment": "positive"} for comment in comments
        ],
        "data_quality": {"sufficient": True, "limitations": []},
        "sources": [
            {"platform": "steam", "url": comments[0].url, "title": "Steam review"}
        ],
    }

    analysis, _ = validate_analysis(
        payload, comments, language="Turkish", category="game"
    )

    assert analysis.sources[0].platform == "steam"
    assert "oyuncuları" in analysis.data_quality.limitations[-1]
    assert "oyuncu eğilimi" in analysis.verdict_reason


def test_validate_analysis_accepts_grounded_web_source() -> None:
    comment = Comment(
        source="web",
        text="Players consistently praise the exploration and build variety.",
        url="https://forum.example/elden-ring",
    )
    payload = {
        "audience_consensus": "Players praise exploration and build variety.",
        "spoiler_free_summary": "A large world with flexible character builds.",
        "spoiler_section": {"summary": "The late game is demanding.", "details": []},
        "praised_aspects": [
            {
                "topic": "Exploration",
                "summary": "The world rewards curiosity.",
                "source_urls": [comment.url],
            }
        ],
        "criticized_aspects": [],
        "who_should_watch": ["Exploration fans"],
        "who_should_skip": ["Players who dislike difficulty"],
        "comment_sentiments": [{"url": comment.url, "sentiment": "positive"}],
        "data_quality": {"sufficient": True, "limitations": []},
        "sources": [
            {"platform": "web", "url": comment.url, "title": "Forum thread"}
        ],
    }

    analysis, _ = validate_analysis(payload, [comment], language="Turkish")

    assert len(analysis.sources) == 1
    assert analysis.sources[0].platform == "web"


def test_validate_analysis_keeps_taste_and_verified_rewatch_details() -> None:
    comments = [
        Comment(
            source="trakt",
            text="The early scene foreshadows the final choice in a subtle way.",
            url="https://trakt.tv/comments/1",
        ),
        Comment(
            source="youtube",
            text="Fans of slow-burn science fiction will appreciate the world building.",
            url="https://www.youtube.com/watch?v=x&lc=1",
        ),
    ]
    payload = {
        "audience_consensus": "Fans praise the world building and foreshadowing.",
        "spoiler_free_summary": "A dense science-fiction film with hidden clues.",
        "spoiler_section": {"summary": "The final choice echoes the opening.", "details": []},
        "praised_aspects": [],
        "criticized_aspects": [],
        "who_should_watch": ["Slow-burn sci-fi fans"],
        "who_should_skip": ["Viewers who want nonstop action"],
        "taste_guidance": {
            "if_you_liked": [
                {"title": "Arrival", "reason": "Similar patient, idea-driven science fiction."}
            ],
            "if_you_disliked": [
                {"title": "Michael Bay action films", "reason": "Different pacing and spectacle."}
            ],
        },
        "rewatch_details": [
            {
                "title": "Opening clue",
                "detail": "A small prop in the opening scene echoes the final decision.",
                "source_urls": ["https://trakt.tv/comments/1"],
                "basis": "comments",
            },
            {
                "title": "Invented clue",
                "detail": "This detail cites a URL that is not in the collected comments.",
                "source_urls": ["https://fake.example/clue"],
                "basis": "comments",
            },
            {
                "title": "Known production detail",
                "detail": "A widely known production choice supports the film's central theme.",
                "source_urls": [],
                "basis": "general",
            },
        ],
        "comment_sentiments": [
            {"url": "https://trakt.tv/comments/1", "sentiment": "positive"},
            {"url": "https://www.youtube.com/watch?v=x&lc=1", "sentiment": "positive"},
        ],
        "data_quality": {"sufficient": True, "limitations": []},
        "sources": [
            {"platform": "trakt", "url": "https://trakt.tv/comments/1", "title": "Trakt"}
        ],
    }

    analysis, _ = validate_analysis(payload, comments, language="Turkish")

    assert analysis.taste_guidance.if_you_liked[0].title == "Arrival"
    assert analysis.taste_guidance.if_you_disliked[0].title == "Michael Bay action films"
    assert [item.title for item in analysis.rewatch_details] == [
        "Opening clue",
        "Known production detail",
    ]
    assert analysis.rewatch_details[1].basis == "general"
    assert analysis.rewatch_details[1].source_urls == []
    assert any("Taste" in item for item in analysis.data_quality.limitations)
    assert any("genel bilgi" in item for item in analysis.data_quality.limitations)


def test_validate_analysis_normalizes_alternative_detail_fields() -> None:
    comment = Comment(
        source="tmdb",
        text="A small background detail explains the character's choice.",
        url="https://www.themoviedb.org/review/detail",
    )
    payload = {
        "audience_consensus": "Audience consensus.",
        "spoiler_free_summary": "Spoiler-free summary.",
        "spoiler_section": {"summary": "Spoiler summary.", "details": []},
        "praised_aspects": [],
        "criticized_aspects": [],
        "who_should_watch": [],
        "who_should_skip": [],
        "taste_guidance": {
            "if_you_liked": ["Arrival"],
            "if_you_disliked": [],
        },
        "rewatch_details": [
            {
                "name": "Background detail",
                "description": "The background prop explains the final choice.",
                "url": comment.url,
                "basis": "comments",
            }
        ],
        "comment_sentiments": [{"url": comment.url, "sentiment": "positive"}],
        "data_quality": {"sufficient": True, "limitations": []},
        "sources": [
            {"platform": "tmdb", "url": comment.url, "title": "TMDB"}
        ],
    }

    analysis, _ = validate_analysis(payload, [comment])

    assert analysis.taste_guidance.if_you_liked[0].title == "Arrival"
    assert analysis.rewatch_details[0].title == "Background detail"
    assert analysis.rewatch_details[0].detail == (
        "The background prop explains the final choice."
    )
