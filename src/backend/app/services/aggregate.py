from __future__ import annotations

import re
from collections.abc import Iterable

from ..models import Comment


def dedupe_comments(comments: Iterable[Comment], min_length: int = 40) -> list[Comment]:
    seen: set[str] = set()
    result: list[Comment] = []
    for comment in comments:
        if len(comment.text) < min_length or not comment.url:
            continue
        key = re.sub(r"[^a-z0-9]+", "", comment.text.casefold())[:160]
        if not key or key in seen:
            continue
        seen.add(key)
        result.append(comment)
    return result
