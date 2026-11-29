from __future__ import annotations

from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from threading import Lock


class SlidingWindowLimiter:
    def __init__(self, per_hour: int, per_day: int) -> None:
        self.per_hour = per_hour
        self.per_day = per_day
        self._events: dict[str, deque[datetime]] = defaultdict(deque)
        self._lock = Lock()

    def allow(self, key: str, now: datetime | None = None) -> tuple[bool, str]:
        now = now or datetime.now(timezone.utc)
        day_ago = now - timedelta(days=1)
        hour_ago = now - timedelta(hours=1)

        with self._lock:
            events = self._events[key]
            while events and events[0] < day_ago:
                events.popleft()

            if len(events) >= self.per_day:
                return False, "daily"
            if sum(1 for timestamp in events if timestamp >= hour_ago) >= self.per_hour:
                return False, "hourly"

            events.append(now)
            return True, ""
