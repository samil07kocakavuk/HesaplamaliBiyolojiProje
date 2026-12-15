import logging
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from .api import router
from .auth import router as auth_router
from .config import get_settings
from .dependencies import get_session
from .discovery import router as discovery_router
from .personalization import router as personalization_router
from .profile import router as profile_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)

settings = get_settings()

app = FastAPI(title=settings.app_name, version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)
app.include_router(discovery_router)
app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(personalization_router)


@app.get("/health")
async def health(session: AsyncSession = Depends(get_session)) -> JSONResponse:
    try:
        await session.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse(
            status_code=503,
            content={"status": "degraded", "db": "down"},
        )
    return JSONResponse(content={"status": "ok", "db": "ok"})


class ExtensionlessStaticFiles(StaticFiles):
    """Serve exported Next.js pages such as /auth from auth.html."""

    async def get_response(self, path: str, scope):  # type: ignore[no-untyped-def]
        response = await super().get_response(path, scope)
        if response.status_code == 404 and not Path(path).suffix:
            html_path = f"{path.rstrip('/')}.html"
            html_response = await super().get_response(html_path, scope)
            if html_response.status_code == 200:
                return html_response
        return response


_static_dir = Path(settings.static_dir) if settings.static_dir else None
if _static_dir is not None and _static_dir.is_dir():
    app.mount(
        "/",
        ExtensionlessStaticFiles(directory=str(_static_dir), html=True),
        name="frontend",
    )
