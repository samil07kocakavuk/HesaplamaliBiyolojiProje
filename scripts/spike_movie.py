"""One-film spike using the production adapters and analysis service.

Run from the repository root:
    ./.venv/Scripts/python.exe scripts/spike_movie.py "Dune: Part Two" 2024

Requires a filled .env (see .env.example). The spike validates data quality,
latency and token usage before the API/UI work continues.
"""

from __future__ import annotations

import asyncio
import json
import sys
import time
from dataclasses import asdict
from pathlib import Path
from typing import Any

import httpx

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.backend.app.analysis import summarize  # noqa: E402
from src.backend.app.config import get_settings  # noqa: E402
from src.backend.app.integrations.tmdb import TMDBClient  # noqa: E402
from src.backend.app.integrations.trakt import TraktClient  # noqa: E402
from src.backend.app.integrations.youtube import YouTubeClient  # noqa: E402
from src.backend.app.services.aggregate import dedupe_comments  # noqa: E402

SETTINGS = get_settings()
OUTPUT_PATH = ROOT / "scripts" / "spike_output.json"


async def safe_call(label: str, coroutine: Any) -> list:
    try:
        value = await coroutine
        print(f"{label}: {len(value)} yorum")
        return value
    except Exception as exc:  # noqa: BLE001 - spike reports and continues
        print(f"{label}: HATA -> {exc}")
        return []


async def main() -> None:
    title = sys.argv[1] if len(sys.argv) > 1 else "Dune: Part Two"
    year = int(sys.argv[2]) if len(sys.argv) > 2 else 2024

    started = time.perf_counter()
    async with httpx.AsyncClient(timeout=60.0, follow_redirects=True) as http:
        tmdb = TMDBClient(http, SETTINGS)
        trakt = TraktClient(http, SETTINGS)
        youtube = YouTubeClient(http, SETTINGS)

        movies = await tmdb.search("movie", title, year)
        if not movies:
            raise RuntimeError(f"TMDB'de film bulunamadı: {title} ({year})")
        movie = movies[0]
        print(f"TMDB: {movie.title} ({movie.release_date[:4]}) id={movie.external_id}")

        tmdb_reviews, trakt_comments, youtube_comments = await asyncio.gather(
            safe_call("TMDB reviews", tmdb.reviews("movie", int(movie.external_id))),
            safe_call(
                "Trakt comments",
                trakt.comments_for_tmdb(
                    int(movie.external_id),
                    "movie",
                    SETTINGS.max_comments_per_source,
                ),
            ),
            safe_call(
                "YouTube comments",
                youtube.comments_for_title(
                    title, year, category="movie", per_source=SETTINGS.max_comments_per_source
                ),
            ),
        )

    comments = dedupe_comments(tmdb_reviews + trakt_comments + youtube_comments)
    print(f"Toplam temiz yorum: {len(comments)}")
    if len(comments) < 5:
        raise RuntimeError("Analiz için yeterli yorum yok; sorguyu veya kaynakları kontrol et.")

    async with httpx.AsyncClient(timeout=120.0) as http:
        analysis, usage = await summarize(http, SETTINGS, movie, comments)

    elapsed = time.perf_counter() - started
    output = {
        "movie": {
            "external_id": movie.external_id,
            "title": movie.title,
            "release_date": movie.release_date,
        },
        "comment_counts": {
            "tmdb": len(tmdb_reviews),
            "trakt": len(trakt_comments),
            "youtube": len(youtube_comments),
            "deduped": len(comments),
        },
        "usage": usage,
        "latency_seconds": round(elapsed, 2),
        "analysis": analysis.model_dump(),
        "comments": [asdict(comment) for comment in comments],
    }
    OUTPUT_PATH.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(output["analysis"], ensure_ascii=False, indent=2))
    print(f"Kaydedildi: {OUTPUT_PATH}")
    print(f"Süre: {elapsed:.1f}s | Token: {usage}")


if __name__ == "__main__":
    asyncio.run(main())
