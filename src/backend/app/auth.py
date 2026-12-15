from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from .config import Settings, get_settings
from .db import User
from .dependencies import get_http_client, get_rate_limiter, get_session
from .services.limits import SlidingWindowLimiter

router = APIRouter(prefix="/api/auth", tags=["auth"])

AvatarColor = Literal["indigo", "emerald", "amber", "rose", "cyan", "violet"]
SupportedLanguage = Literal["tr", "en", "zh", "hi", "es", "ar"]

_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
_PBKDF2_ITERATIONS = 600_000
_GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode((encoded + padding).encode("ascii"))


def normalize_email(raw: str) -> str:
    cleaned = raw.strip().lower()
    if len(cleaned) > 254 or not _EMAIL_RE.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Geçerli bir e-posta adresi girin.",
        )
    return cleaned


def hash_password(password: str, iterations: int = _PBKDF2_ITERATIONS) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return f"pbkdf2_sha256${iterations}${_b64url_encode(salt)}${_b64url_encode(digest)}"


def verify_password(password: str, stored_hash: str | None) -> bool:
    if not stored_hash:
        return False
    parts = stored_hash.split("$")
    if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
        return False
    try:
        iterations = int(parts[1])
        salt = _b64url_decode(parts[2])
        expected = _b64url_decode(parts[3])
    except (ValueError, TypeError):
        return False
    candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return hmac.compare_digest(candidate, expected)


def _secret_bytes(settings: Settings) -> bytes:
    secret = settings.auth_secret_key.strip()
    if not secret:
        if settings.app_env.lower() == "production":
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="AUTH_SECRET_KEY yapılandırılmamış.",
            )
        secret = "mediapulse-dev-secret-change-in-prod"
    return secret.encode("utf-8")


def create_access_token(
    user: User,
    settings: Settings,
    now: datetime | None = None,
) -> tuple[str, int]:
    issued_at = now or _now()
    ttl_seconds = max(1, settings.auth_token_ttl_hours) * 3600
    expires_at = issued_at + timedelta(seconds=ttl_seconds)

    header = _b64url_encode(
        json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8")
    )
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": str(user.id),
                "ver": user.token_version,
                "iat": int(issued_at.timestamp()),
                "exp": int(expires_at.timestamp()),
            },
            separators=(",", ":"),
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    signature = _b64url_encode(
        hmac.new(_secret_bytes(settings), signing_input, hashlib.sha256).digest()
    )
    return f"{header}.{payload}.{signature}", ttl_seconds


def decode_access_token(
    token: str,
    settings: Settings,
    now: datetime | None = None,
) -> dict[str, object]:
    parts = token.strip().split(".")
    if len(parts) != 3:
        raise ValueError("Malformed token")
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(
        _secret_bytes(settings), signing_input, hashlib.sha256
    ).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
        header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:  # noqa: BLE001
        raise ValueError("Invalid token encoding") from exc

    if not hmac.compare_digest(actual_sig, expected_sig):
        raise ValueError("Invalid token signature")
    if not isinstance(header, dict) or header.get("alg") != "HS256":
        raise ValueError("Unsupported token algorithm")
    if not isinstance(payload, dict):
        raise ValueError("Invalid token payload")

    now_ts = int((now or _now()).timestamp())
    exp = payload.get("exp")
    if not isinstance(exp, int) or exp <= now_ts:
        raise ValueError("Token expired")
    return payload


def _extract_bearer(authorization: str | None) -> str | None:
    if not authorization:
        return None
    scheme, _, token = authorization.strip().partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return None
    return token.strip()


async def _resolve_user_from_token(
    token: str,
    session: AsyncSession,
    settings: Settings,
) -> User | None:
    try:
        payload = decode_access_token(token, settings)
        user_id = UUID(str(payload.get("sub", "")))
        token_ver = int(payload.get("ver", 0))  # type: ignore[arg-type]
    except (ValueError, TypeError):
        return None

    user = await session.get(User, user_id)
    if user is None or user.token_version != token_ver:
        return None
    return user


async def get_current_user(
    authorization: str | None = Header(default=None),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> User:
    token = _extract_bearer(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Oturum açmanız gerekiyor.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = await _resolve_user_from_token(token, session, settings)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


async def get_optional_user(
    authorization: str | None = Header(default=None),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> User | None:
    token = _extract_bearer(authorization)
    if not token:
        return None
    return await _resolve_user_from_token(token, session, settings)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _enforce_auth_limit(request: Request, limiter: SlidingWindowLimiter) -> None:
    allowed, bucket = limiter.allow(f"auth:{_client_ip(request)}")
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Çok fazla kimlik doğrulama isteği ({bucket}). Lütfen biraz bekleyin.",
        )


class AuthConfigResponse(BaseModel):
    google_enabled: bool
    google_client_id: str = ""


class UserPublic(BaseModel):
    id: UUID
    email: str
    display_name: str
    avatar_url: str = ""
    avatar_color: str = "indigo"
    preferred_language: str = "tr"
    history_enabled: bool = True
    has_password: bool = True
    has_google: bool = False
    created_at: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserPublic


class RegisterRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(default="", max_length=80)
    preferred_language: SupportedLanguage = "tr"


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class GoogleAuthRequest(BaseModel):
    id_token: str = Field(default="", max_length=4096)
    access_token: str = Field(default="", max_length=4096)


class UpdateProfileRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=80)
    avatar_color: AvatarColor | None = None
    preferred_language: SupportedLanguage | None = None
    history_enabled: bool | None = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(default="", max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


def to_user_public(user: User) -> UserPublic:
    return UserPublic(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        avatar_url=user.avatar_url or "",
        avatar_color=user.avatar_color or "indigo",
        preferred_language=user.preferred_language or "tr",
        history_enabled=bool(user.history_enabled),
        has_password=bool(user.password_hash),
        has_google=bool(user.google_sub),
        created_at=user.created_at.isoformat(),
    )


def _build_auth_response(user: User, settings: Settings) -> AuthResponse:
    token, ttl = create_access_token(user, settings)
    return AuthResponse(
        access_token=token,
        expires_in=ttl,
        user=to_user_public(user),
    )


def _default_display_name(raw_name: str, email: str) -> str:
    cleaned = raw_name.strip()
    if cleaned:
        return cleaned[:80]
    local_part = email.split("@", 1)[0].replace(".", " ").replace("_", " ").strip()
    return (local_part.title() or "Kullanıcı")[:80]


@router.get("/config", response_model=AuthConfigResponse)
async def auth_config(settings: Settings = Depends(get_settings)) -> AuthConfigResponse:
    client_id = settings.google_client_id.strip()
    return AuthConfigResponse(
        google_enabled=bool(client_id),
        google_client_id=client_id,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register_user(
    payload: RegisterRequest,
    request: Request,
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
    limiter: SlidingWindowLimiter = Depends(get_rate_limiter),
) -> AuthResponse:
    _enforce_auth_limit(request, limiter)
    email = normalize_email(payload.email)

    existing = await session.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bu e-posta adresiyle zaten bir hesap mevcut.",
        )

    user = User(
        email=email,
        display_name=_default_display_name(payload.display_name, email),
        password_hash=hash_password(payload.password),
        preferred_language=payload.preferred_language,
    )
    session.add(user)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bu e-posta adresiyle zaten bir hesap mevcut.",
        ) from exc
    await session.refresh(user)
    return _build_auth_response(user, settings)


@router.post("/login", response_model=AuthResponse)
async def login_user(
    payload: LoginRequest,
    request: Request,
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
    limiter: SlidingWindowLimiter = Depends(get_rate_limiter),
) -> AuthResponse:
    _enforce_auth_limit(request, limiter)
    email = normalize_email(payload.email)
    user = await session.scalar(select(User).where(User.email == email))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-posta veya şifre hatalı.",
        )
    if not user.password_hash and user.google_sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Bu hesap Google ile oluşturulmuş. Lütfen Google ile giriş yapın.",
        )
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-posta veya şifre hatalı.",
        )
    return _build_auth_response(user, settings)


async def _verify_google_identity(
    payload: GoogleAuthRequest,
    client_id: str,
    http: httpx.AsyncClient,
) -> dict[str, str]:
    id_token = payload.id_token.strip()
    access_token = payload.access_token.strip()
    if not id_token and not access_token:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Google kimlik doğrulama anahtarı eksik.",
        )

    try:
        if id_token:
            resp = await http.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": id_token},
                timeout=15.0,
            )
            if resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google oturumu doğrulanamadı.",
                )
            data = resp.json()
            if data.get("aud") != client_id or data.get("iss") not in _GOOGLE_ISSUERS:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google istemci kimliği (Client ID) eşleşmiyor.",
                )
            if str(data.get("email_verified", "")).lower() != "true":
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google e-posta adresi doğrulanmamış.",
                )
            sub = str(data.get("sub") or "").strip()
            email = str(data.get("email") or "").strip().lower()
            name = str(data.get("name") or "").strip()
            picture = str(data.get("picture") or "").strip()
        else:
            token_resp = await http.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"access_token": access_token},
                timeout=15.0,
            )
            if token_resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google erişim anahtarı doğrulanamadı.",
                )
            token_data = token_resp.json()
            if client_id not in {token_data.get("aud"), token_data.get("azp")}:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google istemci kimliği (Client ID) eşleşmiyor.",
                )
            if str(token_data.get("email_verified", "")).lower() != "true":
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google e-posta adresi doğrulanmamış.",
                )
            info_resp = await http.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
                timeout=15.0,
            )
            if info_resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google profil bilgisi alınamadı.",
                )
            info = info_resp.json()
            sub = str(info.get("sub") or token_data.get("sub") or "").strip()
            email = str(info.get("email") or token_data.get("email") or "").strip().lower()
            name = str(info.get("name") or "").strip()
            picture = str(info.get("picture") or "").strip()
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google doğrulama servisine şu an ulaşılamıyor.",
        ) from exc

    if not sub or not email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google hesabından geçerli kimlik bilgisi alınamadı.",
        )
    return {
        "sub": sub,
        "email": normalize_email(email),
        "name": name,
        "picture": picture,
    }


@router.post("/google", response_model=AuthResponse)
async def google_login(
    payload: GoogleAuthRequest,
    request: Request,
    http: httpx.AsyncClient = Depends(get_http_client),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
    limiter: SlidingWindowLimiter = Depends(get_rate_limiter),
) -> AuthResponse:
    _enforce_auth_limit(request, limiter)
    client_id = settings.google_client_id.strip()
    if not client_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google ile giriş henüz yapılandırılmadı (GOOGLE_CLIENT_ID eksik).",
        )

    identity = await _verify_google_identity(payload, client_id, http)
    user = await session.scalar(select(User).where(User.google_sub == identity["sub"]))
    if user is None:
        user = await session.scalar(select(User).where(User.email == identity["email"]))
        if user is not None:
            user.google_sub = identity["sub"]
            if identity["picture"] and not user.avatar_url:
                user.avatar_url = identity["picture"]
            user.updated_at = _now()
        else:
            user = User(
                email=identity["email"],
                display_name=_default_display_name(identity["name"], identity["email"]),
                password_hash=None,
                google_sub=identity["sub"],
                avatar_url=identity["picture"],
            )
            session.add(user)

    await session.commit()
    await session.refresh(user)
    return _build_auth_response(user, settings)


@router.get("/me", response_model=UserPublic)
async def get_me(user: User = Depends(get_current_user)) -> UserPublic:
    return to_user_public(user)


@router.patch("/me", response_model=UserPublic)
async def update_me(
    payload: UpdateProfileRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> UserPublic:
    if payload.display_name is not None:
        cleaned = payload.display_name.strip()
        if not cleaned:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Görünen ad boş olamaz.",
            )
        user.display_name = cleaned[:80]
    if payload.avatar_color is not None:
        user.avatar_color = payload.avatar_color
    if payload.preferred_language is not None:
        user.preferred_language = payload.preferred_language
    if payload.history_enabled is not None:
        user.history_enabled = payload.history_enabled

    user.updated_at = _now()
    await session.commit()
    await session.refresh(user)
    return to_user_public(user)


@router.post("/change-password", response_model=AuthResponse)
async def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
    limiter: SlidingWindowLimiter = Depends(get_rate_limiter),
) -> AuthResponse:
    _enforce_auth_limit(request, limiter)
    if user.password_hash:
        if not payload.current_password or not verify_password(
            payload.current_password, user.password_hash
        ):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Mevcut şifreniz hatalı.",
            )

    user.password_hash = hash_password(payload.new_password)
    user.token_version = (user.token_version or 1) + 1
    user.updated_at = _now()
    await session.commit()
    await session.refresh(user)
    return _build_auth_response(user, settings)
