from __future__ import annotations

from datetime import datetime, timedelta, timezone

from src.backend.app.services.limits import SlidingWindowLimiter


def test_hourly_limit_and_window_reset() -> None:
    limiter = SlidingWindowLimiter(per_hour=2, per_day=10)
    now = datetime(2026, 11, 29, 12, tzinfo=timezone.utc)

    assert limiter.allow("ip", now)[0] is True
    assert limiter.allow("ip", now + timedelta(minutes=1))[0] is True
    allowed, reason = limiter.allow("ip", now + timedelta(minutes=2))
    assert allowed is False
    assert reason == "hourly"

    assert limiter.allow("ip", now + timedelta(hours=1, minutes=1))[0] is True


def test_daily_limit() -> None:
    limiter = SlidingWindowLimiter(per_hour=100, per_day=2)
    now = datetime(2026, 11, 29, 12, tzinfo=timezone.utc)

    assert limiter.allow("ip", now)[0] is True
    assert limiter.allow("ip", now + timedelta(minutes=1))[0] is True
    allowed, reason = limiter.allow("ip", now + timedelta(minutes=2))
    assert allowed is False
    assert reason == "daily"
