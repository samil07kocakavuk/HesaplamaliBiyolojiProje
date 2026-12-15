from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "MediaPulse"

    tmdb_read_token: str = ""
    tmdb_api_key: str = ""
    trakt_client_id: str = ""
    youtube_api_key: str = ""
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_fallback_models: str = "gemini-3.1-flash-lite"
    gemini_web_search_enabled: bool = False
    gemini_web_search_max_opinions: int = 12
    hltb_enabled: bool = True
    hltb_timeout_seconds: int = 12
    watchmode_api_key: str = ""

    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/mediapulse"
    static_dir: str = ""

    cache_ttl_hours: int = 24
    max_comments_per_source: int = 30
    daily_budget_usd: float = 5.0
    daily_analysis_limit: int = 50
    rate_limit_per_hour: int = 60
    rate_limit_per_day: int = 300
    admin_token: str = ""
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    auth_secret_key: str = "mediapulse-dev-secret-change-in-prod"
    auth_token_ttl_hours: int = 168
    google_client_id: str = ""
    google_client_secret: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
