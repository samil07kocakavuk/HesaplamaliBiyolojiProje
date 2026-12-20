from __future__ import annotations

import json
import re
from typing import Literal
from urllib.parse import urlparse

import httpx
from pydantic import BaseModel, Field, ValidationError

from .config import Settings
from .facts import MediaFacts
from .models import Category, Comment, Media, MediaSource, release_year


class AnalysisError(RuntimeError):
    pass


Sentiment = Literal["positive", "mixed", "negative", "insufficient"]
Verdict = Literal["watch", "maybe", "skip"]
CommentSentiment = Literal["positive", "neutral", "negative"]
Platform = Literal["trakt", "tmdb", "youtube", "steam", "web"]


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


class SimilarTitle(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    reason: str = Field(default="", max_length=400)


class TasteGuidance(BaseModel):
    if_you_liked: list[SimilarTitle] = Field(default_factory=list)
    if_you_disliked: list[SimilarTitle] = Field(default_factory=list)


class RewatchDetail(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    detail: str = Field(min_length=1, max_length=900)
    source_urls: list[str] = Field(default_factory=list)
    basis: Literal["comments", "general"] = "comments"


class SimilarMedia(BaseModel):
    category: Category
    source: MediaSource
    external_id: str
    title: str
    release_date: str = ""
    image_url: str = ""
    reason: str = ""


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
    taste_guidance: TasteGuidance = Field(default_factory=TasteGuidance)
    facts: MediaFacts = Field(default_factory=MediaFacts)
    similar_media: list[SimilarMedia] = Field(default_factory=list)
    rewatch_details: list[RewatchDetail] = Field(default_factory=list)
    data_quality: DataQuality
    sources: list[SourceRef] = []


CATEGORY_CONTEXT: dict[Category, dict[str, str]] = {
    "movie": {
        "subject": "film",
        "audience": "viewers",
        "action": "watch",
        "aspects": "story, acting, directing, visuals, music, and pacing",
    },
    "series": {
        "subject": "TV series",
        "audience": "viewers",
        "action": "watch",
        "aspects": (
            "story, characters, acting, season consistency, pacing, and episode structure"
        ),
    },
    "game": {
        "subject": "video game",
        "audience": "players",
        "action": "play",
        "aspects": (
            "gameplay, graphics, performance and optimization, story, content and "
            "updates, monetization, and multiplayer"
        ),
    },
}


def build_prompt(media: Media, comments: list[Comment], language: str = "English") -> str:
    payload = [comment.for_prompt() for comment in comments]
    year = release_year(media.release_date) or "unknown"
    context = CATEGORY_CONTEXT[media.category]
    subject = context["subject"]
    platforms = '"trakt" | "tmdb" | "youtube" | "steam" | "web"'
    return f"""You are MediaPulse, an audience-opinion analysis system.

Analyze the audience comments provided below for the {subject} "{media.title}" ({year}).
Use ONLY the comments for sentiment, consensus and praised/criticized aspects.
For `taste_guidance` and general-knowledge `rewatch_details`, you may use widely
known general knowledge about this exact work; never invent quotes, sources or URLs.
Do not treat these comments as representative of all {context["audience"]}.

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
  "taste_guidance": {{
    "if_you_liked": [
      {{"title": "well-known comparable title", "reason": "1 sentence in {language}"}}
    ],
    "if_you_disliked": [
      {{"title": "well-known comparable title", "reason": "1 sentence in {language}"}}
    ]
  }},
  "rewatch_details": [
    {{
      "title": "short detail title in {language}",
      "detail": "unnoticed detail or foreshadowing clue, 1-3 sentences in {language}",
      "source_urls": ["url"],
      "basis": "comments" | "general"
    }}
  ],
  "comment_sentiments": [
    {{"url": "exact input URL", "sentiment": "positive" | "neutral" | "negative"}}
  ],
  "data_quality": {{"sufficient": true, "limitations": ["..."]}},
  "sources": [{{"platform": {platforms}, "url": "url", "title": "short label"}}]
}}

Rules:
- Return 6-10 sources covering all available platforms.
  Include 2-3 sources per platform where possible.
- Return exactly one `comment_sentiments` item for EVERY input comment URL. Do not omit any URL.
- Use only URLs present in the input comments.
- Every aspect must cite at least one URL from the input comments.
- Prefer recurring themes over one-off opinions; return 4-5 praised and 4-5 criticized aspects.
- Focus on aspects relevant to a {subject}: {context["aspects"]}.
- who_should_watch/who_should_skip mean which {context["audience"]}
  should {context["action"]} it.
- taste_guidance: 8-10 widely known comparable {subject} titles for
  "if_you_liked"; 5-6 for "if_you_disliked".
  "if_you_liked" means works a fan of this item probably enjoyed; "if_you_disliked"
  means works a detractor probably disliked. Use general knowledge only here;
  do not add these titles to `sources`. Omit a direction if you are not confident.
- rewatch_details: 3-5 details, foreshadowing clues, callbacks or small touches.
  If the detail is supported by an input comment, set basis="comments" and cite
  its URL. Only use basis="general" for widely known, high-confidence details;
  source_urls must then be empty. Never invent facts or URLs.
- Do not calculate percentages; the application calculates them from your labels.
- spoiler_free_summary must not reveal plot twists, endings, deaths, or major reveals.
- spoiler_section may contain spoilers; it is hidden behind a user toggle.
- If there are too few relevant comments, set data_quality.sufficient to false.
- Use neutral, non-offensive wording; do not invent slang or explicit terms.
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
    if "steamcommunity.com" in host or "steampowered.com" in host:
        return "steam"
    scheme = urlparse(url).scheme.casefold()
    if scheme in {"http", "https"} and host:
        return "web"
    return None


def _verdict_for(
    positive: int,
    neutral: int,
    negative: int,
    labeled: int,
    language: str,
    category: Category = "movie",
) -> tuple[Sentiment, Verdict, str]:
    if labeled < 5:
        if language.lower().startswith("turk"):
            reason = (
                "Yeterli sayıda sınıflandırılmış yorum yok; "
                "bu yüzden net bir karar vermiyorum."
            )
        else:
            reason = "There are not enough classified comments to make a confident decision."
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
        audience = "oyuncu" if category == "game" else "izleyici"
        reason = (
            f"Sınıflandırılan {labeled} yorumun %{round(positive_pct * 100)}’i olumlu, "
            f"%{round(negative_pct * 100)}’i olumsuz. Bu, genel {audience} eğilimidir; "
            "kişisel zevk ve tür tercihi farklı olabilir."
        )
    else:
        audience = "player" if category == "game" else "audience"
        reason = (
            f"Of {labeled} classified comments, {round(positive_pct * 100)}% are positive "
            f"and {round(negative_pct * 100)}% are negative. This is the general {audience} "
            "trend; personal taste and genre preference may differ."
        )
    return sentiment, verdict, reason


def validate_analysis(
    payload: dict,
    comments: list[Comment],
    language: str = "tr",
    category: Category = "movie",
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

    rewatch_details: list[dict] = []
    rewatch_items = payload.get("rewatch_details", [])
    if not isinstance(rewatch_items, list):
        rewatch_items = []
        dropped += 1
    for item in rewatch_items:
        if not isinstance(item, dict):
            dropped += 1
            continue
        title = item.get("title") or item.get("topic") or item.get("name")
        detail = (
            item.get("detail")
            or item.get("description")
            or item.get("text")
            or item.get("summary")
        )
        raw_urls = (
            item.get("source_urls")
            or item.get("source_url")
            or item.get("url")
            or []
        )
        if isinstance(raw_urls, str):
            raw_urls = [raw_urls]
        urls = [url for url in raw_urls if url in allowed]
        dropped += len(raw_urls) - len(urls)
        if not title or not detail:
            dropped += 1
            continue
        basis = item.get("basis")
        if basis not in {"comments", "general"}:
            basis = "comments"
        if basis == "comments" and not urls:
            dropped += 1
            continue
        item["title"] = str(title)[:160]
        item["detail"] = str(detail)[:900]
        item["source_urls"] = [] if basis == "general" else urls[:3]
        item["basis"] = basis
        rewatch_details.append(item)
    payload["rewatch_details"] = rewatch_details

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
    overall, verdict, reason = _verdict_for(
        positive, neutral, negative, labeled, language, category
    )

    quality = payload.setdefault("data_quality", {})
    if not isinstance(quality, dict):
        quality = {"sufficient": False, "limitations": []}
        payload["data_quality"] = quality
    limitations = list(quality.get("limitations") or [])
    if language.lower().startswith("turk"):
        audience = "oyuncuları" if category == "game" else "izleyicileri"
        limitations.append(
            "Yüzdeler, model tarafından etiketlenen yorumlara dayanır; "
            f"tüm {audience} temsil etmez."
        )
    else:
        audience = "players" if category == "game" else "viewers"
        limitations.append(
            "Percentages are based on model-labelled comments and do not represent "
            f"all {audience}."
        )
    if coverage < 0.5:
        quality["sufficient"] = False
        limitations.append(
            "Yorumların yarısından azı sınıflandırılabildi."
            if language.lower().startswith("turk")
            else "Less than half of the comments could be classified."
        )
    taste = payload.get("taste_guidance") or {}
    if isinstance(taste, dict):
        for direction in ("if_you_liked", "if_you_disliked"):
            entries = taste.get(direction)
            if not isinstance(entries, list):
                continue
            taste[direction] = [
                {"title": entry, "reason": ""}
                if isinstance(entry, str)
                else entry
                for entry in entries
                if isinstance(entry, (str, dict)) and entry
            ]
    if isinstance(taste, dict) and (
        taste.get("if_you_liked") or taste.get("if_you_disliked")
    ):
        limitations.append(
            "Taste eşleşmeleri modelin genel bilgisine dayanır; izleyici yorumu değildir."
            if language.lower().startswith("turk")
            else "Taste matches use general model knowledge, not audience comments."
        )
    if any(item.get("basis") == "general" for item in rewatch_details):
        limitations.append(
            "Bazı yeniden izleme detayları modelin genel bilgisine dayanır."
            if language.lower().startswith("turk")
            else "Some rewatch details use general model knowledge."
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
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end > start:
        candidate = re.sub(r",\s*([}\]])", r"\1", text[start : end + 1])
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

    raise AnalysisError("Gemini geçerli JSON döndürmedi.")


async def summarize(
    http: httpx.AsyncClient,
    settings: Settings,
    media: Media,
    comments: list[Comment],
    language: str = "English",
) -> tuple[Analysis, dict]:
    if not settings.gemini_api_key:
        raise AnalysisError("GEMINI_API_KEY doldurulmalı.")

    prompt = build_prompt(media, comments, language)
    fallbacks = [
        model.strip()
        for model in settings.gemini_fallback_models.split(",")
        if model.strip()
    ]
    models = list(dict.fromkeys([settings.gemini_model, *fallbacks]))
    last_response: httpx.Response | None = None
    last_analysis_error: AnalysisError | None = None

    for model in models:
        for _attempt in range(2):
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
                break
            response.raise_for_status()
            data = response.json()
            try:
                text = data["candidates"][0]["content"]["parts"][0]["text"]
            except (KeyError, IndexError) as exc:
                last_analysis_error = AnalysisError("Gemini yanıtında içerik bulunamadı.")
                last_analysis_error.__cause__ = exc
                continue

            try:
                analysis, dropped = validate_analysis(
                    _extract_json(text), comments, language, media.category
                )
            except AnalysisError as exc:
                last_analysis_error = exc
                continue

            usage = data.get("usageMetadata", {})
            usage["dropped_invalid_source_links"] = dropped
            usage["model_used"] = model
            return analysis, usage

    if last_analysis_error is not None:
        raise last_analysis_error
    if last_response is not None:
        last_response.raise_for_status()
    raise AnalysisError("Gemini için kullanılabilir model bulunamadı.")


_KEYWORD_TRANSLATION_CACHE: dict[tuple[str, tuple[str, ...]], list[str]] = {}
_MAX_KEYWORD_CACHE = 500


async def translate_keywords(
    http: httpx.AsyncClient,
    settings: Settings,
    keywords: list[str],
    language: str,
) -> list[str]:
    """Translate theme/feature keywords into the requested target language."""
    if not keywords or language == "English" or not settings.gemini_api_key:
        return keywords

    cache_key = (language, tuple(keywords))
    cached = _KEYWORD_TRANSLATION_CACHE.get(cache_key)
    if cached is not None:
        return list(cached)

    prompt = (
        f"Translate these film/series/game theme tags into {language}. "
        "Keep each tag concise (1-4 words) and natural. "
        "Return ONLY a JSON array of strings in the exact same order and length:\n"
        f"{json.dumps(keywords, ensure_ascii=False)}"
    )
    fallbacks = [
        model.strip()
        for model in settings.gemini_fallback_models.split(",")
        if model.strip()
    ]
    models = list(dict.fromkeys([settings.gemini_model, *fallbacks]))

    for model in models:
        try:
            response = await http.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                params={"key": settings.gemini_api_key},
                json={
                    "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "responseMimeType": "application/json",
                        "temperature": 0.1,
                        "thinkingConfig": {"thinkingLevel": "minimal"},
                    },
                },
            )
            if response.status_code in {404, 429, 503}:
                continue
            response.raise_for_status()
            data = response.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(text)
            if (
                isinstance(parsed, list)
                and len(parsed) == len(keywords)
                and all(isinstance(item, str) and item.strip() for item in parsed)
            ):
                translated = [item.strip() for item in parsed]
                if len(_KEYWORD_TRANSLATION_CACHE) >= _MAX_KEYWORD_CACHE:
                    _KEYWORD_TRANSLATION_CACHE.clear()
                _KEYWORD_TRANSLATION_CACHE[cache_key] = translated
                return list(translated)
        except Exception:  # noqa: BLE001
            continue
    return keywords
