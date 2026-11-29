from __future__ import annotations

import json

import httpx
import pytest

from src.backend.app.analysis import AnalysisError, build_prompt, summarize, validate_analysis
from src.backend.app.config import Settings
from src.backend.app.models import Comment, Movie

MOVIE = Movie(tmdb_id=1, title="Dune: Part Two", release_date="2024-03-01")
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


def test_build_prompt_contains_movie_and_comments() -> None:
    prompt = build_prompt(MOVIE, COMMENTS, "Turkish")

    assert "Dune: Part Two" in prompt
    assert "https://trakt.tv/comments/1" in prompt
    assert "Turkish" in prompt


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
