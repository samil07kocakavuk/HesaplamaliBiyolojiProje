from fastapi.testclient import TestClient

from src.backend.app.dependencies import get_session
from src.backend.app.main import app


class HealthySession:
    async def execute(self, *args, **kwargs):
        return None


class BrokenSession:
    async def execute(self, *args, **kwargs):
        raise RuntimeError("db down")


async def healthy_session():
    yield HealthySession()


async def broken_session():
    yield BrokenSession()


def test_health_returns_ok() -> None:
    app.dependency_overrides[get_session] = healthy_session
    try:
        response = TestClient(app).get("/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "db": "ok"}


def test_health_returns_503_when_db_is_down() -> None:
    app.dependency_overrides[get_session] = broken_session
    try:
        response = TestClient(app).get("/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    assert response.json() == {"status": "degraded", "db": "down"}
