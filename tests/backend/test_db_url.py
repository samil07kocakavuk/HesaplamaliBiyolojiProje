from src.backend.app.db import normalize_database_url


def test_normalize_neon_postgres_url() -> None:
    url = (
        "postgresql://user:pass@ep-cool-pooler.us-east-2.aws.neon.tech/mediapulse"
        "?sslmode=require&channel_binding=require"
    )

    normalized = normalize_database_url(url)

    assert normalized.startswith("postgresql+asyncpg://")
    assert "sslmode=" not in normalized
    assert "channel_binding=" not in normalized
    assert "ssl=require" in normalized


def test_sqlite_url_is_unchanged() -> None:
    url = "sqlite+aiosqlite:///./dev.db"

    assert normalize_database_url(url) == url
