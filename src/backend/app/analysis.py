from __future__ import annotations

import json
import re
from typing import Literal
from urllib.parse import urlparse

import httpx
from pydantic import BaseModel, Field, ValidationError

from .config import Settings
from .models import Comment, Movie


class AnalysisError(RuntimeError):
    pass


Sentiment = Literal["positive", "mixed", "negative", "insufficient"]
Verdict = Literal["watch", "maybe", "skip"]
CommentSentiment = Literal["positive", "neutral", "negative"]
Platform = Literal["trakt", "tmdb", "youtube"]


class Aspect(BaseModel):
    topic: str = Field(min_length=1, max_length=80)
    summary: str = Field(min_length=1, max_length=600)
    source_urls: list[str] = Field(min_length=1)


class SourceRef(BaseModel):
    platform: Platform
    url: str
    title: str = ""


class DataQuality(BaseModel):
    sufficient: bool
    limitations: list[str] = []


class CommentSentimentItem(BaseModel):
    url: str
    sentiment: CommentSentiment


class SentimentBreakdown(BaseModel):
    positive: int
    neutral: int
    negative: int
    total: int
    coverage: float


class SpoilerSection(BaseModel):
    summary: str = Field(min_length=1, max_length=1500)
    details: list[str] = []


class Analysis(BaseModel):
    overall_sentiment: Sentiment
    verdict: Verdict
    verdict_reason: str
    audience_consensus: str = Field(min_length=1, max_length=2000)
    spoiler_free_summary: str = Field(min_length=1, max_length=1500)
    spoiler_section: SpoilerSection
    sentiment_breakdown: SentimentBreakdown
    comment_sentiments: list[CommentSentimentItem] = []
    praised_aspects: list[Aspect] = []
    criticized_aspects: list[Aspect] = []
    who_should_watch: list[str] = []
    who_should_skip: list[str] = []
    data_quality: DataQuality
    sources: list[SourceRef] = []


def build_prompt(movie: Movie, comments: list[Comment], language: str = "English") -> str:
    payload = [comment.for_prompt() for comment in comments]
    year = movie.release_date[:4] if movie.release_date else "unknown"
    return f"""You are MediaPulse, an audience-opinion analysis system.

Analyze ONLY the audience comments provided below for "{movie.title}" ({year}).
Do not use outside knowledge. Do not invent quotes, reviews, sources or URLs.
Do not treat these comments as representative of all viewers.

Return one JSON object with exactly this shape:
{{
  "audience_consensus": "2-3 neutral sentences in {language}",
  "spoiler_free_summary": "2-3 sentences in {language} with NO plot spoilers",
  "spoiler_section": {{
    "summary": "2-3 sentences in {language} with spoilers",
    "details": ["3-5 concrete spoiler observations in {language}"]
  }},
  "praised_aspects": [
    {{
      "topic": "short label in {language}",
      "summary": "1-2 sentences in {language}",
      "source_urls": ["url"]
    }}
  ],
  "criticized_aspects": [
    {{
      "topic": "short label in {language}",
      "summary": "1-2 sentences in {language}",
      "source_urls": ["url"]
    }}
  ],
  "who_should_watch": ["2-3 short bullets in {language}"],
  "who_should_skip": ["2-3 short bullets in {language}"],
  "comment_sentiments": [
    {{"url": "exact input URL", "sentiment": "positive" | "neutral" | "negative"}}
  ],
  "data_quality": {{"sufficient": true, "limitations": ["..."]}},
  "sources": [{{"platform": "trakt" | "tmdb" | "youtube", "url": "url", "title": "short label"}}]
}}

Rules:
- Return 6-10 sources covering all available platforms.
  Include 2-3 sources per platform where possible.
- Return exactly one `comment_sentiments` item for EVERY input comment URL. Do not omit any URL.
- Use only URLs present in the input comments.
- Every aspect must cite at least one URL from the input comments.
- Prefer recurring themes over one-off opinions; return 4-5 praised and 4-5 criticized aspects.
- Do not calculate percentages; the application calculates them from your labels.
- spoiler_free_summary must not reveal plot twists, endings, deaths, or major reveals.
- spoiler_section may contain spoilers; it is hidden behind a user toggle.
- If there are too few relevant comments, set data_quality.sufficient to false.
- Write all reader-facing text in {language}.

Comments:
{json.dumps(payload, ensure_ascii=False)}
"""


def _platform_for_url(url: str) -> Platform | None:
    host = urlparse(url).netloc.casefold()
    if "trakt.tv" in host:
        return "trakt"
    if "themoviedb.org" in host:
        return "tmdb"
    if "youtube.com" in host or "youtu.be" in host:
        return "youtube"
    return None


def _verdict_for(
    positive: int, neutral: int, negative: int, labeled: int, language: str
) -> tuple[Sentiment, Verdict, str]:
    if labeled < 5:
        if language.lower().startswith("turk"):
            reason = (
                "Yeterli sayıda sınıflandırılmış yorum yok; "
                "bu yüzden net bir izleme kararı vermiyorum."
            )
        else:
            reason = "There are not enough classified comments to make a confident watch decision."
        return "insufficient", "maybe", reason

    positive_pct = positive / labeled
    negative_pct = negative / labeled

    if positive_pct >= 0.55 and positive_pct > negative_pct:
        sentiment: Sentiment = "positive"
    elif negative_pct >= 0.55 and negative_pct > positive_pct:
        sentiment = "negative"
    else:
        sentiment = "mixed"

    if positive_pct >= 0.60 and negative_pct <= 0.25:
        verdict: Verdict = "watch"
    elif negative_pct >= 0.50 or positive_pct <= 0.25:
        verdict = "skip"
    else:
        verdict = "maybe"

    if language.lower().startswith("turk"):
        reason = (
            f"Sınıflandırılan {labeled} yorumun %{round(positive_pct * 100)}’i olumlu, "
            f"%{round(negative_pct * 100)}’i olumsuz. Bu, genel izleyici eğilimidir; "
            "kişisel zevk ve tür tercihi farklı olabilir."
        )
    else:
        reason = (
            f"Of {labeled} classified comments, {round(positive_pct * 100)}% are positive "
            f"and {round(negative_pct * 100)}% are negative. This is the general audience "
            "trend; personal taste and genre preference may differ."
        )
    return sentiment, verdict, reason


def validate_analysis(
    payload: dict, comments: list[Comment], language: str = "tr"
) -> tuple[Analysis, int]:
    allowed = {comment.url for comment in comments}
    dropped = 0

    for bucket in ("praised_aspects", "criticized_aspects"):
        cleaned: list[dict] = []
        for aspect in payload.get(bucket, []):
            urls = [url for url in aspect.get("source_urls", []) if url in allowed]
            dropped += len(aspect.get("source_urls", [])) - len(urls)
            if urls:
                aspect["source_urls"] = urls
                cleaned.append(aspect)
        payload[bucket] = cleaned

    sources: list[dict] = []
    seen_sources: set[str] = set()
    for source in payload.get("sources", []):
        url = source.get("url", "")
        platform = _platform_for_url(url)
        if url not in allowed or platform is None or url in seen_sources:
            dropped += 1
            continue
        seen_sources.add(url)
        sources.append({"platform": platform, "url": url, "title": source.get("title", "")})
    payload["sources"] = sources[:10]

    labels: dict[str, str] = {}
    for item in payload.get("comment_sentiments", []):
        url = item.get("url", "")
        sentiment = item.get("sentiment")
        if url in allowed and sentiment in {"positive", "neutral", "negative"}:
            labels[url] = sentiment
        else:
            dropped += 1

    positive = sum(1 for value in labels.values() if value == "positive")
    neutral = sum(1 for value in labels.values() if value == "neutral")
    negative = sum(1 for value in labels.values() if value == "negative")
    labeled = len(labels)
    total = len(comments)
    coverage = round(labeled / total, 3) if total else 0.0
    overall, verdict, reason = _verdict_for(positive, neutral, negative, labeled, language)

    quality = payload.setdefault("data_quality", {})
    if not isinstance(quality, dict):
        quality = {"sufficient": False, "limitations": []}
        payload["data_quality"] = quality
    limitations = list(quality.get("limitations") or [])
    limitations.append(
        "Yüzdeler, model tarafından etiketlenen yorumlara dayanır; tüm izleyicileri temsil etmez."
        if language.lower().startswith("turk")
        else "Percentages are based on model-labelled comments and do not represent all viewers."
    )
    if coverage < 0.5:
        quality["sufficient"] = False
        limitations.append(
            "Yorumların yarısından azı sınıflandırılabildi."
            if language.lower().startswith("turk")
            else "Less than half of the comments could be classified."
        )
    quality["limitations"] = limitations

    payload.update(
        {
            "overall_sentiment": overall,
            "verdict": verdict,
            "verdict_reason": reason,
            "sentiment_breakdown": {
                "positive": positive,
                "neutral": neutral,
                "negative": negative,
                "total": total,
                "coverage": coverage,
            },
            "comment_sentiments": [
                {"url": url, "sentiment": value} for url, value in labels.items()
            ],
        }
    )

    try:
        analysis = Analysis.model_validate(payload)
    except ValidationError as exc:
        raise AnalysisError(f"Gemini çıktısı şemaya uymuyor: {exc}") from exc
    return analysis, dropped


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise AnalysisError("Gemini geçerli JSON döndürmedi.") from exc


async def summarize(
    http: httpx.AsyncClient,
    settings: Settings,
    movie: Movie,
    comments: list[Comment],
    language: str = "English",
) -> tuple[Analysis, dict]:
    if not settings.gemini_api_key:
        raise AnalysisError("GEMINI_API_KEY doldurulmalı.")

    prompt = build_prompt(movie, comments, language)
    fallbacks = [
        model.strip()
        for model in settings.gemini_fallback_models.split(",")
        if model.strip()
    ]
    models = list(dict.fromkeys([settings.gemini_model, *fallbacks]))
    last_response: httpx.Response | None = None

    for model in models:
        response = await http.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            params={"key": settings.gemini_api_key},
            json={
                "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                "generationConfig": {
                    "responseMimeType": "application/json",
                    "temperature": 0.2,
                    "thinkingConfig": {"thinkingLevel": "minimal"},
                },
            },
        )
        if response.status_code in {404, 429, 503}:
            last_response = response
            continue
        response.raise_for_status()
        data = response.json()
        try:
            text = data["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError) as exc:
            raise AnalysisError("Gemini yanıtında içerik bulunamadı.") from exc

        analysis, dropped = validate_analysis(_extract_json(text), comments, language)
        usage = data.get("usageMetadata", {})
        usage["dropped_invalid_source_links"] = dropped
        usage["model_used"] = model
        return analysis, usage

    if last_response is not None:
        last_response.raise_for_status()
    raise AnalysisError("Gemini için kullanılabilir model bulunamadı.")
