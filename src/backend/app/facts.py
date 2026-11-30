from __future__ import annotations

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


def age_reason_fallback(rating: str) -> str:
    value = rating.casefold()
    if any(token in value for token in ("18", "r18", "nc-17", "tv-ma", "mature")):
        return "Yoğun şiddet, olgun temalar veya yetişkin içeriği içerebilir."
    if any(token in value for token in ("16", "15", "14", "13", "12", "pg-13")):
        return "Şiddet, korku veya olgun temalar içerebilir."
    if any(token in value for token in ("7", "6", "pg", "tv-pg", "tv-y7")):
        return "Hafif şiddet, korku veya aileye uygun olmayan temalar içerebilir."
    return ""
