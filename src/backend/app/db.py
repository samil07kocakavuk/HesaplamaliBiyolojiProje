from __future__ import annotations

from datetime import datetime, timezone
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from uuid import UUID, uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from .config import get_settings


class Base(DeclarativeBase):
    pass


def _now() -> datetime:
    return datetime.now(timezone.utc)


class MediaItem(Base):
    __tablename__ = "media_items"
    __table_args__ = (
        UniqueConstraint(
            "category",
            "source",
            "external_id",
            name="uq_media_identity",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    tmdb_id: Mapped[int | None] = mapped_column(
        Integer, unique=True, index=True, nullable=True
    )
    source: Mapped[str] = mapped_column(String(20), default="tmdb")
    external_id: Mapped[str] = mapped_column(String(64))
    category: Mapped[str] = mapped_column(String(20), default="movie")
    title: Mapped[str] = mapped_column(String(300))
    original_title: Mapped[str] = mapped_column(String(300), default="")
    release_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    analyses: Mapped[list["Analysis"]] = relationship(
        back_populates="media_item", cascade="all, delete-orphan", lazy="selectin"
    )


class Analysis(Base):
    __tablename__ = "analyses"
    __table_args__ = (
        UniqueConstraint(
            "media_item_id",
            "language",
            "prompt_version",
            "model",
            name="uq_analysis_cache_key",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    media_item_id: Mapped[UUID] = mapped_column(
        ForeignKey("media_items.id", ondelete="CASCADE"), index=True
    )
    language: Mapped[str] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(20), default="completed")
    sentiment: Mapped[str | None] = mapped_column(String(20), nullable=True)
    result_json: Mapped[dict] = mapped_column(JSON)
    model: Mapped[str] = mapped_column(String(100))
    prompt_version: Mapped[str] = mapped_column(String(20), default="v1")
    cost_usd_ticks: Mapped[int] = mapped_column(Integer, default=0)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)

    media_item: Mapped[MediaItem] = relationship(back_populates="analyses", lazy="selectin")
    sources: Mapped[list["AnalysisSource"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan", lazy="selectin"
    )
    usage_events: Mapped[list["UsageEvent"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan", lazy="selectin"
    )


class AnalysisSource(Base):
    __tablename__ = "analysis_sources"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    analysis_id: Mapped[UUID] = mapped_column(
        ForeignKey("analyses.id", ondelete="CASCADE"), index=True
    )
    platform: Mapped[str] = mapped_column(String(20))
    url: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text, default="")
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    analysis: Mapped[Analysis] = relationship(back_populates="sources")


class UsageEvent(Base):
    __tablename__ = "usage_events"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    analysis_id: Mapped[UUID] = mapped_column(
        ForeignKey("analyses.id", ondelete="CASCADE"), index=True
    )
    prompt_tokens: Mapped[int] = mapped_column(Integer, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, default=0)
    total_tokens: Mapped[int] = mapped_column(Integer, default=0)
    cost_usd_ticks: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    analysis: Mapped[Analysis] = relationship(back_populates="usage_events")


class AnalysisFeedback(Base):
    __tablename__ = "analysis_feedback"
    __table_args__ = (
        UniqueConstraint(
            "analysis_id", "visitor_id", name="uq_analysis_feedback_vote"
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    analysis_id: Mapped[UUID] = mapped_column(
        ForeignKey("analyses.id", ondelete="CASCADE"), index=True
    )
    visitor_id: Mapped[str] = mapped_column(String(64))
    vote: Mapped[str] = mapped_column(String(4))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class CachedPayload(Base):
    __tablename__ = "cached_payloads"

    cache_key: Mapped[str] = mapped_column(String(180), primary_key=True)
    category: Mapped[str] = mapped_column(String(30), index=True)
    payload_json: Mapped[dict] = mapped_column(JSON)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    google_sub: Mapped[str | None] = mapped_column(
        String(128), unique=True, index=True, nullable=True
    )
    avatar_url: Mapped[str] = mapped_column(Text, default="")
    avatar_color: Mapped[str] = mapped_column(String(24), default="indigo")
    preferred_language: Mapped[str] = mapped_column(String(10), default="tr")
    history_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    token_version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    media_entries: Mapped[list["UserMediaEntry"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", lazy="selectin"
    )
    history_entries: Mapped[list["UserHistoryEntry"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", lazy="selectin"
    )


class UserMediaEntry(Base):
    __tablename__ = "user_media_entries"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "category",
            "source",
            "external_id",
            name="uq_user_media_entry",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    category: Mapped[str] = mapped_column(String(20))
    source: Mapped[str] = mapped_column(String(20), default="tmdb")
    external_id: Mapped[str] = mapped_column(String(64))
    title: Mapped[str] = mapped_column(String(300))
    release_date: Mapped[str] = mapped_column(String(32), default="")
    image_url: Mapped[str] = mapped_column(Text, default="")
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=True)
    list_status: Mapped[str] = mapped_column(String(20), default="none")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    user: Mapped[User] = relationship(back_populates="media_entries")


class UserHistoryEntry(Base):
    __tablename__ = "user_history"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    event_type: Mapped[str] = mapped_column(String(20))
    category: Mapped[str] = mapped_column(String(20))
    query_text: Mapped[str] = mapped_column(String(200), default="")
    source: Mapped[str] = mapped_column(String(20), default="")
    external_id: Mapped[str] = mapped_column(String(64), default="")
    title: Mapped[str] = mapped_column(String(300), default="")
    release_date: Mapped[str] = mapped_column(String(32), default="")
    image_url: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_now, index=True
    )

    user: Mapped[User] = relationship(back_populates="history_entries")




def normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://") :]
    if not url.startswith("postgresql+asyncpg://"):
        return url

    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query))
    if "sslmode" in query:
        query["ssl"] = query.pop("sslmode")
    query.pop("channel_binding", None)
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


def create_engine_and_session(
    database_url: str,
) -> tuple[AsyncEngine, async_sessionmaker[AsyncSession]]:
    engine = create_async_engine(database_url, pool_pre_ping=True)
    return engine, async_sessionmaker(engine, expire_on_commit=False)


_engine, async_session_factory = create_engine_and_session(
    normalize_database_url(get_settings().database_url)
)
engine = _engine


async def init_db(engine: AsyncEngine) -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

        if engine.dialect.name == "postgresql":
            await connection.execute(
                text(
                    "ALTER TABLE media_items "
                    "ADD COLUMN IF NOT EXISTS category VARCHAR(20) NOT NULL DEFAULT 'movie'"
                )
            )
            await connection.execute(
                text(
                    "ALTER TABLE media_items "
                    "ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'tmdb'"
                )
            )
            await connection.execute(
                text(
                    "ALTER TABLE media_items "
                    "ADD COLUMN IF NOT EXISTS external_id VARCHAR(64)"
                )
            )
            await connection.execute(
                text(
                    "UPDATE media_items "
                    "SET external_id = COALESCE(tmdb_id::text, id::text) "
                    "WHERE external_id IS NULL"
                )
            )
            await connection.execute(
                text("ALTER TABLE media_items ALTER COLUMN external_id SET NOT NULL")
            )
            await connection.execute(
                text("ALTER TABLE media_items ALTER COLUMN tmdb_id DROP NOT NULL")
            )
            await connection.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_media_identity "
                    "ON media_items (category, source, external_id)"
                )
            )
        elif engine.dialect.name == "sqlite":
            columns = await connection.execute(text("PRAGMA table_info(media_items)"))
            names = {row[1] for row in columns}
            if "external_id" not in names:
                raise RuntimeError(
                    "Eski SQLite şeması tespit edildi. Yerel dev.db dosyasını silip "
                    "scripts/init_db.py komutunu yeniden çalıştırın; üretim PostgreSQL "
                    "şeması otomatik güncellenir."
                )
