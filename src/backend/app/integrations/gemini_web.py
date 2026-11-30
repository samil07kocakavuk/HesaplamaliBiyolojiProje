from __future__ import annotations

import json
import re
from typing import Any
from urllib.parse import urlparse

import httpx

from ..config import Settings
from ..models import Comment, Media, release_year
from ..text import clean_text


class WebResearchError(RuntimeError):
    pass


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise WebResearchError("Gemini web araması geçerli JSON döndürmedi.") from exc


def _citation_urls(candidate: dict[str, Any]) -> set[str]:
    urls: set[str] = set()
    metadata = candidate.get("groundingMetadata") or {}
    for chunk in metadata.get("groundingChunks") or []:
        web = chunk.get("web") or {}
        if web.get("uri"):
            urls.add(str(web["uri"]))
    for part in (candidate.get("content") or {}).get("parts") or []:
        for annotation in part.get("annotations") or []:
            if annotation.get("type") == "url_citation" and annotation.get("url"):
                urls.add(str(annotation["url"]))
    return urls


def _normalize_url(url: str) -> str:
    return url.split("#", 1)[0].rstrip("/")


def _web_prompt(media: Media, limit: int) -> str:
    year = release_year(media.release_date) or "unknown"
    label = {"movie": "film", "series": "TV series", "game": "video game"}[
        media.category
    ]
    return f"""You are MediaPulse's web research assistant.

Search the public web for recent audience opinions about the {label}
"{media.title}" ({year}). Focus on real viewer/player discussions, reviews and
forum comments, not official marketing copy.

Return one JSON object:
{{
  "opinions": [
    {{
      "text": "1-3 sentence opinion summary in the source's language",
      "url": "exact source page URL",
      "title": "short source label"
    }}
  ]
}}

Rules:
- Return up to {limit} distinct opinions.
- Every `url` MUST be a page you actually found through Google Search and must
  be present in the grounding citations. Do not invent URLs.
- Prefer comment/discussion/review pages over store pages.
- Do not copy long passages; summarize the opinion in your own words.
- Do not add plot spoilers.
- Use only public pages that are accessible without login.
"""


async def research_web(
    http: httpx.AsyncClient,
    settings: Settings,
    media: Media,
    limit: int | None = None,
) -> list[Comment]:
    if not settings.gemini_web_search_enabled:
        return []
    if not settings.gemini_api_key:
        raise WebResearchError("Gemini web araması için GEMINI_API_KEY gerekli.")

    limit = limit or settings.gemini_web_search_max_opinions
    prompt = _web_prompt(media, limit)
    fallbacks = [
        model.strip()
        for model in settings.gemini_fallback_models.split(",")
        if model.strip()
    ]
    models = list(dict.fromkeys([settings.gemini_model, *fallbacks]))
    last_error: str | None = None

    for model in models:
        response = await http.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            params={"key": settings.gemini_api_key},
            json={
                "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                "tools": [{"google_search": {}}],
                "generationConfig": {
                    "responseMimeType": "application/json",
                    "temperature": 0.2,
                },
            },
        )
        if response.status_code in {404, 429, 503}:
            last_error = f"{model}: HTTP {response.status_code}"
            if response.status_code == 429:
                break
            continue
        try:
            response.raise_for_status()
        except httpx.HTTPStatusError as exc:
            raise WebResearchError(
                f"Gemini web araması HTTP {response.status_code} döndürdü."
            ) from exc
        data = response.json()
        candidate = (data.get("candidates") or [{}])[0]
        try:
            text = candidate["content"]["parts"][0]["text"]
        except (KeyError, IndexError, TypeError) as exc:
            raise WebResearchError(
                "Gemini web araması yanıtında içerik bulunamadı."
            ) from exc

        allowed = {
            _normalize_url(url)
            for url in _citation_urls(candidate)
            if urlparse(url).scheme in {"http", "https"}
        }
        if not allowed:
            raise WebResearchError(
                "Gemini web araması kaynak URL'si döndürmedi; yorumlar eklenmedi."
            )

        payload = _extract_json(text)
        opinions = payload.get("opinions")
        if not isinstance(opinions, list):
            raise WebResearchError("Gemini web araması 'opinions' listesi döndürmedi.")

        comments: list[Comment] = []
        seen_urls: set[str] = set()
        for item in opinions:
            if not isinstance(item, dict):
                continue
            url = str(item.get("url") or "")
            normalized = _normalize_url(url)
            opinion = clean_text(str(item.get("text") or ""))
            if (
                normalized not in allowed
                or normalized in seen_urls
                or len(opinion) < 40
            ):
                continue
            seen_urls.add(normalized)
            comments.append(
                Comment(
                    source="web",
                    text=opinion,
                    url=url,
                    author=str(item.get("title") or "Web"),
                )
            )
            if len(comments) >= limit:
                break
        if not comments:
            raise WebResearchError(
                "Gemini web araması doğrulanmış görüş döndürmedi."
            )
        return comments

    raise WebResearchError(
        "Gemini Google Search grounding kullanılamadı"
        + (f" ({last_error})." if last_error else ".")
    )
