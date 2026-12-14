from __future__ import annotations

from collections.abc import AsyncIterator

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from src.backend.app.config import Settings, get_settings
from src.backend.app.db import init_db
from src.backend.app.dependencies import get_http_client, get_rate_limiter, get_session
from src.backend.app.main import app
from src.backend.app.services.limits import SlidingWindowLimiter

GOOGLE_CLIENT_ID = "1234567890-testclient.apps.googleusercontent.com"


def _make_settings(google_client_id: str = GOOGLE_CLIENT_ID) -> Settings:
    return Settings(
        app_env="development",
        auth_secret_key="unit-test-secret-key",
        auth_token_ttl_hours=24,
        google_client_id=google_client_id,
    )


@pytest.fixture
def auth_test_env(monkeypatch: pytest.MonkeyPatch):
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    import asyncio

    asyncio.run(init_db(engine))

    state: dict[str, object] = {
        "settings": _make_settings(),
        "limiter": SlidingWindowLimiter(per_hour=30, per_day=100),
    }

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if "oauth2.googleapis.com/tokeninfo" in url:
            id_token = request.url.params.get("id_token")
            access_token = request.url.params.get("access_token")
            if id_token == "valid-google-id-token":
                return httpx.Response(
                    200,
                    json={
                        "iss": "https://accounts.google.com",
                        "aud": GOOGLE_CLIENT_ID,
                        "sub": "google-sub-101",
                        "email": "GoogleUser@example.com",
                        "email_verified": "true",
                        "name": "Ahmet Google",
                        "picture": "https://lh3.googleusercontent.com/a/avatar1",
                    },
                )
            if id_token == "wrong-aud-token":
                return httpx.Response(
                    200,
                    json={
                        "iss": "https://accounts.google.com",
                        "aud": "other-client.apps.googleusercontent.com",
                        "sub": "google-sub-999",
                        "email": "attacker@example.com",
                        "email_verified": "true",
                    },
                )
            if access_token == "valid-google-access-token":
                return httpx.Response(
                    200,
                    json={
                        "aud": GOOGLE_CLIENT_ID,
                        "azp": GOOGLE_CLIENT_ID,
                        "sub": "google-sub-202",
                        "email": "existing@example.com",
                        "email_verified": "true",
                    },
                )
            return httpx.Response(400, json={"error_description": "Invalid Value"})

        if "googleapis.com/oauth2/v3/userinfo" in url:
            auth_header = request.headers.get("Authorization", "")
            if auth_header == "Bearer valid-google-access-token":
                return httpx.Response(
                    200,
                    json={
                        "sub": "google-sub-202",
                        "email": "existing@example.com",
                        "name": "Existing Linked",
                        "picture": "https://lh3.googleusercontent.com/a/avatar2",
                    },
                )
            return httpx.Response(401, json={"error": "invalid_token"})

        return httpx.Response(404)

    transport = httpx.MockTransport(handler)

    async def override_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    async def override_http() -> AsyncIterator[httpx.AsyncClient]:
        async with httpx.AsyncClient(transport=transport) as client:
            yield client

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_http_client] = override_http
    app.dependency_overrides[get_settings] = lambda: state["settings"]
    app.dependency_overrides[get_rate_limiter] = lambda: state["limiter"]

    with TestClient(app) as client:
        yield client, state

    app.dependency_overrides.clear()
    asyncio.run(engine.dispose())


def test_auth_config_reflects_google_client_id(auth_test_env) -> None:
    client, state = auth_test_env

    resp = client.get("/api/auth/config")
    assert resp.status_code == 200
    assert resp.json() == {
        "google_enabled": True,
        "google_client_id": GOOGLE_CLIENT_ID,
    }

    state["settings"] = _make_settings(google_client_id="")
    resp_disabled = client.get("/api/auth/config")
    assert resp_disabled.status_code == 200
    assert resp_disabled.json() == {
        "google_enabled": False,
        "google_client_id": "",
    }


def test_register_login_profile_update_and_password_rotation(auth_test_env) -> None:
    client, _ = auth_test_env

    reg = client.post(
        "/api/auth/register",
        json={
            "email": "  Ahmet.Test@Example.com ",
            "password": "StrongPassword123",
            "display_name": "Ahmet Can",
            "preferred_language": "tr",
        },
    )
    assert reg.status_code == 201
    reg_body = reg.json()
    token = reg_body["access_token"]
    assert reg_body["user"]["email"] == "ahmet.test@example.com"
    assert reg_body["user"]["display_name"] == "Ahmet Can"
    assert reg_body["user"]["has_password"] is True
    assert reg_body["user"]["has_google"] is False

    # Duplicate email returns 409
    dup = client.post(
        "/api/auth/register",
        json={"email": "ahmet.test@example.com", "password": "AnotherPassword123"},
    )
    assert dup.status_code == 409

    # Wrong password returns 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "ahmet.test@example.com", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    # Valid login works case-insensitively
    login = client.post(
        "/api/auth/login",
        json={"email": "AHMET.TEST@EXAMPLE.COM", "password": "StrongPassword123"},
    )
    assert login.status_code == 200

    # Profile update (/api/auth/me)
    patched = client.patch(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "display_name": "Ahmet Yıldız",
            "avatar_color": "emerald",
            "preferred_language": "en",
            "history_enabled": False,
        },
    )
    assert patched.status_code == 200
    assert patched.json()["display_name"] == "Ahmet Yıldız"
    assert patched.json()["avatar_color"] == "emerald"
    assert patched.json()["preferred_language"] == "en"
    assert patched.json()["history_enabled"] is False

    # Password rotation invalidates old token and issues a fresh token
    bad_pw_change = client.post(
        "/api/auth/change-password",
        headers={"Authorization": f"Bearer {token}"},
        json={"current_password": "wrong", "new_password": "NewStrongPassword456"},
    )
    assert bad_pw_change.status_code == 401

    pw_change = client.post(
        "/api/auth/change-password",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "current_password": "StrongPassword123",
            "new_password": "NewStrongPassword456",
        },
    )
    assert pw_change.status_code == 200
    new_token = pw_change.json()["access_token"]

    old_me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert old_me.status_code == 401

    new_me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {new_token}"})
    assert new_me.status_code == 200


def test_google_login_creates_and_links_accounts(auth_test_env) -> None:
    client, state = auth_test_env

    # Rejects token with mismatched Google Client ID
    bad_aud = client.post("/api/auth/google", json={"id_token": "wrong-aud-token"})
    assert bad_aud.status_code == 401

    # Creates new user via Google id_token
    g_login = client.post("/api/auth/google", json={"id_token": "valid-google-id-token"})
    assert g_login.status_code == 200
    g_user = g_login.json()["user"]
    assert g_user["email"] == "googleuser@example.com"
    assert g_user["display_name"] == "Ahmet Google"
    assert g_user["has_google"] is True
    assert g_user["has_password"] is False

    # Trying password login on Google-only account gives clear 401
    pw_attempt = client.post(
        "/api/auth/login",
        json={"email": "googleuser@example.com", "password": "AnyPassword123"},
    )
    assert pw_attempt.status_code == 401
    assert "Google" in pw_attempt.json()["detail"]

    # Existing email+password account gets linked when signing in with Google access_token
    existing = client.post(
        "/api/auth/register",
        json={"email": "existing@example.com", "password": "ExistingPassword123"},
    )
    assert existing.status_code == 201
    existing_id = existing.json()["user"]["id"]

    linked = client.post(
        "/api/auth/google",
        json={"access_token": "valid-google-access-token"},
    )
    assert linked.status_code == 200
    assert linked.json()["user"]["id"] == existing_id
    assert linked.json()["user"]["has_google"] is True
    assert linked.json()["user"]["has_password"] is True

    # Returns 503 if GOOGLE_CLIENT_ID is empty
    state["settings"] = _make_settings(google_client_id="")
    unconfigured = client.post(
        "/api/auth/google", json={"id_token": "valid-google-id-token"}
    )
    assert unconfigured.status_code == 503


def test_auth_rate_limiting(auth_test_env) -> None:
    client, state = auth_test_env
    state["limiter"] = SlidingWindowLimiter(per_hour=2, per_day=5)

    for _ in range(2):
        r = client.post(
            "/api/auth/login",
            json={"email": "nobody@example.com", "password": "wrongpassword"},
        )
        assert r.status_code == 401

    throttled = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "wrongpassword"},
    )
    assert throttled.status_code == 429
