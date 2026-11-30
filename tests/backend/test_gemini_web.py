from __future__ import annotations

import json

import httpx
import pytest

from src.backend.app.config import Settings
from src.backend.app.integrations.gemini_web import WebResearchError, research_web
from src.backend.app.models import Media

GAME = Media(
    source="steam",
    external_id="1245620",
    category="game",
    title="ELDEN RING",
    release_date="2022",
)


@pytest.mark.asyncio
async def test_research_web_keeps_only_grounded_citations() -> None:
    valid_url = "https://forum.example/elden-ring-thread"
    hallucinated_url = "https://fake.example/not-real"

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path.endswith(":generateContent")
        body = json.loads(request.content)
        assert body["tools"] == [{"google_search": {}}]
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
                                            "opinions": [
                                                {
                                                    "text": (
                                                        "Players praise the open world and the "
                                                        "freedom to choose their own route."
                                                    ),
                                                    "url": valid_url,
                                                    "title": "Forum thread",
                                                },
                                                {
                                                    "text": (
                                                        "This opinion has a URL that was not "
                                                        "returned in the grounding citations."
                                                    ),
                                                    "url": hallucinated_url,
                                                    "title": "Fake",
                                                },
                                                {
                                                    "text": "Too short",
                                                    "url": valid_url,
                                                    "title": "Short",
                                                },
                                            ]
                                        }
                                    )
                                }
                            ]
                        },
                        "groundingMetadata": {
                            "groundingChunks": [{"web": {"uri": valid_url}}]
                        },
                    }
                ]
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        comments = await research_web(
            http,
            Settings(
                gemini_api_key="test",
                gemini_web_search_enabled=True,
                gemini_model="web-test",
                gemini_fallback_models="",
            ),
            GAME,
        )

    assert len(comments) == 1
    assert comments[0].source == "web"
    assert comments[0].url == valid_url
    assert "open world" in comments[0].text


@pytest.mark.asyncio
async def test_research_web_reports_missing_quota() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"error": "quota"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        with pytest.raises(WebResearchError, match="grounding"):
            await research_web(
                http,
                Settings(
                    gemini_api_key="test",
                    gemini_web_search_enabled=True,
                    gemini_model="web-test",
                    gemini_fallback_models="",
                ),
                GAME,
            )


@pytest.mark.asyncio
async def test_research_web_disabled_makes_no_request() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("request should not be made")

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        comments = await research_web(
            http,
            Settings(gemini_api_key="test", gemini_web_search_enabled=False),
            GAME,
        )

    assert comments == []
