from __future__ import annotations

import asyncio
import re

from howlongtobeatpy import HowLongToBeat


def _normalize(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", value.casefold())


async def lookup_hltb(title: str, timeout: float = 12) -> dict[str, float] | None:
    """Best-effort HowLongToBeat lookup; never blocks an analysis indefinitely."""
    results = []
    for query in dict.fromkeys((title.title(), title)):
        try:
            results = await asyncio.wait_for(
                HowLongToBeat().async_search(query), timeout=timeout
            )
        except Exception:
            continue
        if results:
            break
    if not results:
        return None
    normalized = _normalize(title)
    entry = next(
        (item for item in results if _normalize(item.game_name) == normalized),
        results[0],
    )
    values = {
        "main": float(getattr(entry, "main_story", 0) or 0),
        "extra": float(getattr(entry, "main_extra", 0) or 0),
        "completionist": float(getattr(entry, "completionist", 0) or 0),
    }
    if not any(values.values()):
        return None
    return values
