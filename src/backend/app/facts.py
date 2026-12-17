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


_AGE_REASON_FALLBACKS: dict[str, dict[str, str]] = {
    "adult": {
        "tr": "Yoğun şiddet, olgun temalar veya yetişkin içeriği içerebilir.",
        "en": "May contain intense violence, mature themes, or adult content.",
        "zh": "可能包含强烈暴力、成熟主题或成人内容。",
        "hi": "इसमें तीव्र हिंसा, परिपक्व विषय या वयस्क सामग्री हो सकती है।",
        "es": "Puede contener violencia intensa, temas maduros o contenido para adultos.",
        "ar": "قد يحتوي على عنف شديد أو مواضيع ناضجة أو محتوى للبالغين.",
    },
    "teen": {
        "tr": "Şiddet, korku veya olgun temalar içerebilir.",
        "en": "May contain violence, fear, or mature themes.",
        "zh": "可能包含暴力、恐怖或成熟主题。",
        "hi": "इसमें हिंसा, भय या परिपक्व विषय हो सकते हैं।",
        "es": "Puede contener violencia, miedo o temas maduros.",
        "ar": "قد يحتوي على عنف أو رعب أو مواضيع ناضجة.",
    },
    "family": {
        "tr": "Hafif şiddet, korku veya aileye uygun olmayan temalar içerebilir.",
        "en": "May contain mild violence, fear, or parental-guidance themes.",
        "zh": "可能包含轻微暴力、恐惧或需家长指导的主题。",
        "hi": "इसमें हल्की हिंसा, भय या अभिभावक मार्गदर्शन वाले विषय हो सकते हैं।",
        "es": "Puede contener violencia leve, miedo o temas que requieren guía paterna.",
        "ar": "قد يحتوي على عنف خفيف أو خوف أو مواضيع تتطلب إشرافاً عائلياً.",
    },
}

_LANG_ALIASES: dict[str, str] = {
    "tr": "tr",
    "turkish": "tr",
    "en": "en",
    "english": "en",
    "zh": "zh",
    "schinese": "zh",
    "tchinese": "zh",
    "simplified chinese": "zh",
    "hi": "hi",
    "hindi": "hi",
    "es": "es",
    "spanish": "es",
    "latam": "es",
    "ar": "ar",
    "arabic": "ar",
}


def age_reason_fallback(rating: str, language: str = "tr") -> str:
    value = rating.casefold()
    lang = _LANG_ALIASES.get((language or "tr").strip().casefold(), "en")
    if any(token in value for token in ("18", "17", "r18", "nc-17", "tv-ma", "mature")):
        return _AGE_REASON_FALLBACKS["adult"][lang]
    if any(token in value for token in ("16", "15", "14", "13", "12", "pg-13")):
        return _AGE_REASON_FALLBACKS["teen"][lang]
    if any(token in value for token in ("10", "7", "6", "pg", "tv-pg", "tv-y7")):
        return _AGE_REASON_FALLBACKS["family"][lang]
    return ""
