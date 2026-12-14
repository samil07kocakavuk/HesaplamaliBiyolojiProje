from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from .auth import get_current_user
from .db import User, UserHistoryEntry, UserMediaEntry
from .dependencies import get_session
from .models import Category, MediaSource

logger = logging.getLogger("mediapulse.profile")

router = APIRouter(prefix="/api/profile", tags=["profile"])

ListStatus = Literal["none", "watchlist", "completed"]
ActiveListStatus = Literal["watchlist", "completed"]
HistoryEventType = Literal["search", "analyze"]

MAX_HISTORY_PER_USER = 100


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _resolve_source(category: Category, source: MediaSource | None) -> MediaSource:
    if source is not None:
        return source
    return "steam" if category == "game" else "tmdb"


class LibraryEntryOut(BaseModel):
    id: UUID
    category: Category
    source: MediaSource
    external_id: str
    title: str
    release_date: str = ""
    image_url: str = ""
    is_favorite: bool
    list_status: ListStatus
    created_at: str
    updated_at: str


class LibraryUpsertRequest(BaseModel):
    category: Category
    source: MediaSource | None = None
    external_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=300)
    release_date: str = Field(default="", max_length=32)
    image_url: str = Field(default="", max_length=2048)
    is_favorite: bool | None = None
    list_status: ListStatus | None = None


class LibraryUpsertResponse(BaseModel):
    removed: bool
    item: LibraryEntryOut | None = None


class FavoriteCreateRequest(BaseModel):
    category: Category
    source: MediaSource | None = None
    external_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=300)
    release_date: str = Field(default="", max_length=32)
    image_url: str = Field(default="", max_length=2048)


class RemoveResponse(BaseModel):
    removed: bool


class HistoryEntryOut(BaseModel):
    id: UUID
    event_type: HistoryEventType
    category: Category
    query_text: str = ""
    source: str = ""
    external_id: str = ""
    title: str = ""
    release_date: str = ""
    image_url: str = ""
    created_at: str


class HistoryRecordRequest(BaseModel):
    event_type: HistoryEventType
    category: Category
    query_text: str = Field(default="", max_length=200)
    source: str = Field(default="", max_length=20)
    external_id: str = Field(default="", max_length=64)
    title: str = Field(default="", max_length=300)
    release_date: str = Field(default="", max_length=32)
    image_url: str = Field(default="", max_length=2048)


class HistoryRecordResponse(BaseModel):
    recorded: bool
    item: HistoryEntryOut | None = None


class HistoryClearResponse(BaseModel):
    deleted_count: int


def _to_library_out(entry: UserMediaEntry) -> LibraryEntryOut:
    status_val: ListStatus = (
        entry.list_status  # type: ignore[assignment]
        if entry.list_status in {"none", "watchlist", "completed"}
        else "none"
    )
    source_val: MediaSource = "steam" if entry.source == "steam" else "tmdb"
    cat_val: Category = (
        entry.category  # type: ignore[assignment]
        if entry.category in {"movie", "series", "game"}
        else "movie"
    )
    return LibraryEntryOut(
        id=entry.id,
        category=cat_val,
        source=source_val,
        external_id=entry.external_id,
        title=entry.title,
        release_date=entry.release_date or "",
        image_url=entry.image_url or "",
        is_favorite=bool(entry.is_favorite),
        list_status=status_val,
        created_at=entry.created_at.isoformat(),
        updated_at=entry.updated_at.isoformat(),
    )


def _to_history_out(entry: UserHistoryEntry) -> HistoryEntryOut:
    ev_val: HistoryEventType = (
        "search" if entry.event_type == "search" else "analyze"
    )
    cat_val: Category = (
        entry.category  # type: ignore[assignment]
        if entry.category in {"movie", "series", "game"}
        else "movie"
    )
    return HistoryEntryOut(
        id=entry.id,
        event_type=ev_val,
        category=cat_val,
        query_text=entry.query_text or "",
        source=entry.source or "",
        external_id=entry.external_id or "",
        title=entry.title or "",
        release_date=entry.release_date or "",
        image_url=entry.image_url or "",
        created_at=entry.created_at.isoformat(),
    )


async def _trim_user_history(session: AsyncSession, user_id: UUID) -> None:
    stale_ids_result = await session.scalars(
        select(UserHistoryEntry.id)
        .where(UserHistoryEntry.user_id == user_id)
        .order_by(UserHistoryEntry.created_at.desc())
        .offset(MAX_HISTORY_PER_USER)
    )
    stale_ids = list(stale_ids_result)
    if stale_ids:
        await session.execute(
            delete(UserHistoryEntry).where(UserHistoryEntry.id.in_(stale_ids))
        )


async def record_search_history(
    session: AsyncSession,
    user: User,
    category: Category,
    query_text: str,
) -> UserHistoryEntry | None:
    if not user.history_enabled:
        return None
    cleaned = query_text.strip()[:200]
    if not cleaned:
        return None

    existing = await session.scalar(
        select(UserHistoryEntry).where(
            UserHistoryEntry.user_id == user.id,
            UserHistoryEntry.event_type == "search",
            UserHistoryEntry.category == category,
            func.lower(UserHistoryEntry.query_text) == cleaned.lower(),
        )
    )
    if existing is not None:
        existing.query_text = cleaned
        existing.created_at = _now()
    else:
        existing = UserHistoryEntry(
            user_id=user.id,
            event_type="search",
            category=category,
            query_text=cleaned,
        )
        session.add(existing)

    await session.flush()
    await _trim_user_history(session, user.id)
    await session.commit()
    await session.refresh(existing)
    return existing


async def record_analyze_history(
    session: AsyncSession,
    user: User,
    *,
    category: Category,
    source: str,
    external_id: str,
    title: str,
    release_date: str = "",
    image_url: str = "",
) -> UserHistoryEntry | None:
    if not user.history_enabled:
        return None
    ext_id = external_id.strip()[:64]
    clean_title = title.strip()[:300]
    if not ext_id or not clean_title:
        return None
    clean_source = (source.strip() or ("steam" if category == "game" else "tmdb"))[:20]

    existing = await session.scalar(
        select(UserHistoryEntry).where(
            UserHistoryEntry.user_id == user.id,
            UserHistoryEntry.event_type == "analyze",
            UserHistoryEntry.category == category,
            UserHistoryEntry.source == clean_source,
            UserHistoryEntry.external_id == ext_id,
        )
    )
    if existing is not None:
        existing.title = clean_title
        if release_date.strip():
            existing.release_date = release_date.strip()[:32]
        if image_url.strip():
            existing.image_url = image_url.strip()[:2048]
        existing.created_at = _now()
    else:
        existing = UserHistoryEntry(
            user_id=user.id,
            event_type="analyze",
            category=category,
            source=clean_source,
            external_id=ext_id,
            title=clean_title,
            release_date=release_date.strip()[:32],
            image_url=image_url.strip()[:2048],
        )
        session.add(existing)

    await session.flush()
    await _trim_user_history(session, user.id)
    await session.commit()
    await session.refresh(existing)
    return existing


@router.get("/library", response_model=list[LibraryEntryOut])
async def list_library(
    category: Category | None = Query(default=None),
    favorites_only: bool = Query(default=False),
    list_status: ActiveListStatus | None = Query(default=None),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[LibraryEntryOut]:
    stmt = select(UserMediaEntry).where(UserMediaEntry.user_id == user.id)
    if category is not None:
        stmt = stmt.where(UserMediaEntry.category == category)
    if favorites_only:
        stmt = stmt.where(UserMediaEntry.is_favorite.is_(True))
    if list_status is not None:
        stmt = stmt.where(UserMediaEntry.list_status == list_status)
    stmt = stmt.order_by(UserMediaEntry.updated_at.desc())

    rows = list(await session.scalars(stmt))
    return [_to_library_out(row) for row in rows]


@router.put("/library", response_model=LibraryUpsertResponse)
async def upsert_library_entry(
    payload: LibraryUpsertRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> LibraryUpsertResponse:
    source = _resolve_source(payload.category, payload.source)
    ext_id = payload.external_id.strip()
    entry = await session.scalar(
        select(UserMediaEntry).where(
            UserMediaEntry.user_id == user.id,
            UserMediaEntry.category == payload.category,
            UserMediaEntry.source == source,
            UserMediaEntry.external_id == ext_id,
        )
    )

    now = _now()
    if entry is None:
        is_fav = payload.is_favorite if payload.is_favorite is not None else True
        status_val: ListStatus = payload.list_status or "none"
        if not is_fav and status_val == "none":
            return LibraryUpsertResponse(removed=True, item=None)
        entry = UserMediaEntry(
            user_id=user.id,
            category=payload.category,
            source=source,
            external_id=ext_id,
            title=payload.title.strip(),
            release_date=payload.release_date.strip(),
            image_url=payload.image_url.strip(),
            is_favorite=is_fav,
            list_status=status_val,
            created_at=now,
            updated_at=now,
        )
        session.add(entry)
    else:
        entry.title = payload.title.strip() or entry.title
        if payload.release_date.strip():
            entry.release_date = payload.release_date.strip()
        if payload.image_url.strip():
            entry.image_url = payload.image_url.strip()
        if payload.is_favorite is not None:
            entry.is_favorite = payload.is_favorite
        if payload.list_status is not None:
            entry.list_status = payload.list_status
        entry.updated_at = now

        if not entry.is_favorite and entry.list_status == "none":
            await session.delete(entry)
            await session.commit()
            return LibraryUpsertResponse(removed=True, item=None)

    await session.commit()
    await session.refresh(entry)
    return LibraryUpsertResponse(removed=False, item=_to_library_out(entry))


@router.delete("/library/{category}/{external_id}", response_model=RemoveResponse)
async def remove_library_entry(
    category: Category,
    external_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RemoveResponse:
    entry = await session.scalar(
        select(UserMediaEntry).where(
            UserMediaEntry.user_id == user.id,
            UserMediaEntry.category == category,
            UserMediaEntry.external_id == external_id.strip(),
        )
    )
    if entry is None:
        return RemoveResponse(removed=False)
    await session.delete(entry)
    await session.commit()
    return RemoveResponse(removed=True)


@router.get("/favorites", response_model=list[LibraryEntryOut])
async def list_favorites(
    category: Category | None = Query(default=None),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[LibraryEntryOut]:
    stmt = select(UserMediaEntry).where(
        UserMediaEntry.user_id == user.id,
        UserMediaEntry.is_favorite.is_(True),
    )
    if category is not None:
        stmt = stmt.where(UserMediaEntry.category == category)
    stmt = stmt.order_by(UserMediaEntry.updated_at.desc())

    rows = list(await session.scalars(stmt))
    return [_to_library_out(row) for row in rows]


@router.post("/favorites", response_model=LibraryEntryOut)
async def add_favorite(
    payload: FavoriteCreateRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> LibraryEntryOut:
    resp = await upsert_library_entry(
        LibraryUpsertRequest(
            category=payload.category,
            source=payload.source,
            external_id=payload.external_id,
            title=payload.title,
            release_date=payload.release_date,
            image_url=payload.image_url,
            is_favorite=True,
        ),
        user=user,
        session=session,
    )
    assert resp.item is not None
    return resp.item


@router.delete("/favorites/{category}/{external_id}", response_model=RemoveResponse)
async def remove_favorite(
    category: Category,
    external_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RemoveResponse:
    entry = await session.scalar(
        select(UserMediaEntry).where(
            UserMediaEntry.user_id == user.id,
            UserMediaEntry.category == category,
            UserMediaEntry.external_id == external_id.strip(),
        )
    )
    if entry is None or not entry.is_favorite:
        return RemoveResponse(removed=False)

    if entry.list_status == "none":
        await session.delete(entry)
    else:
        entry.is_favorite = False
        entry.updated_at = _now()
    await session.commit()
    return RemoveResponse(removed=True)


@router.get("/history", response_model=list[HistoryEntryOut])
async def list_history(
    event_type: HistoryEventType | None = Query(default=None),
    category: Category | None = Query(default=None),
    limit: int = Query(default=40, ge=1, le=100),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[HistoryEntryOut]:
    stmt = select(UserHistoryEntry).where(UserHistoryEntry.user_id == user.id)
    if event_type is not None:
        stmt = stmt.where(UserHistoryEntry.event_type == event_type)
    if category is not None:
        stmt = stmt.where(UserHistoryEntry.category == category)
    stmt = stmt.order_by(UserHistoryEntry.created_at.desc()).limit(limit)

    rows = list(await session.scalars(stmt))
    return [_to_history_out(row) for row in rows]


@router.post("/history", response_model=HistoryRecordResponse)
async def create_history_entry(
    payload: HistoryRecordRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> HistoryRecordResponse:
    if payload.event_type == "search":
        if not payload.query_text.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Arama geçmişi için query_text zorunludur.",
            )
        entry = await record_search_history(
            session, user, payload.category, payload.query_text
        )
    else:
        if not payload.external_id.strip() or not payload.title.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="İnceleme geçmişi için external_id ve title zorunludur.",
            )
        entry = await record_analyze_history(
            session,
            user,
            category=payload.category,
            source=payload.source,
            external_id=payload.external_id,
            title=payload.title,
            release_date=payload.release_date,
            image_url=payload.image_url,
        )

    if entry is None:
        return HistoryRecordResponse(recorded=False, item=None)
    return HistoryRecordResponse(recorded=True, item=_to_history_out(entry))


@router.delete("/history/{entry_id}", response_model=RemoveResponse)
async def delete_history_entry(
    entry_id: UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> RemoveResponse:
    entry = await session.scalar(
        select(UserHistoryEntry).where(
            UserHistoryEntry.id == entry_id,
            UserHistoryEntry.user_id == user.id,
        )
    )
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Geçmiş kaydı bulunamadı.",
        )
    await session.delete(entry)
    await session.commit()
    return RemoveResponse(removed=True)


@router.delete("/history", response_model=HistoryClearResponse)
async def clear_history(
    event_type: HistoryEventType | None = Query(default=None),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> HistoryClearResponse:
    stmt = delete(UserHistoryEntry).where(UserHistoryEntry.user_id == user.id)
    if event_type is not None:
        stmt = stmt.where(UserHistoryEntry.event_type == event_type)
    result = await session.execute(stmt)
    await session.commit()
    return HistoryClearResponse(deleted_count=int(result.rowcount or 0))
