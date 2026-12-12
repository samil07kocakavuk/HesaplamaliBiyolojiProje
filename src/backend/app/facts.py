from __future__ import annotations

import re

from pydantic import BaseModel, Field


class MediaFacts(BaseModel):
    genres: list[str] = Field(default_factory=list)
    age_rating: str = ""
    age_reasons: list[str] = Field(default_factory=list)
    runtime_minutes: int | None = None
    seasons: int | None = None
    episodes: int | None = None
    streaming_services: list[str] = Field(default_factory=list)
    hltb_main_hours: float | None = None
    hltb_extra_hours: float | None = None
    hltb_completionist_hours: float | None = None


_AGE_RATING_MAP: dict[str, str] = {
    "g": "0+",
    "u": "0+",
    "tv-g": "0+",
    "tv-y": "0+",
    "genel izleyici": "0+",
    "genel": "0+",
    "all": "0+",
    "pg": "7+",
    "tv-pg": "7+",
    "tv-y7": "7+",
    "tv-y7-fv": "7+",
    "pg-13": "13+",
    "tv-14": "14+",
    "r": "17+",
    "nc-17": "18+",
    "tv-ma": "18+",
    "r18": "18+",
    "esrb ec": "0+",
    "esrb e": "0+",
    "esrb e10+": "10+",
    "esrb e10": "10+",
    "esrb t": "13+",
    "esrb m": "17+",
    "esrb ao": "18+",
}


def normalize_age_rating(raw: str) -> str:
    cleaned = raw.strip()
    if not cleaned:
        return ""
    lowered = cleaned.casefold()
    if lowered in {"nr", "ur", "unrated", "not rated", "n/a"}:
        return ""
    if lowered in _AGE_RATING_MAP:
        return _AGE_RATING_MAP[lowered]
    match = re.search(r"(\d{1,2})", cleaned)
    if match:
        age = int(match.group(1))
        return f"{age}+"
    return ""


def age_reason_fallback(rating: str) -> str:
    value = rating.casefold()
    if any(token in value for token in ("18", "r18", "nc-17", "tv-ma", "mature")):
        return "Yoğun şiddet, olgun temalar veya yetişkin içeriği içerebilir."
    if any(token in value for token in ("16", "15", "14", "13", "12", "pg-13")):
        return "Şiddet, korku veya olgun temalar içerebilir."
    if any(token in value for token in ("7", "6", "pg", "tv-pg", "tv-y7")):
        return "Hafif şiddet, korku veya aileye uygun olmayan temalar içerebilir."
    return ""
