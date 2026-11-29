"""Create the MVP database tables.

Run from the repository root:
    ./.venv/Scripts/python.exe scripts/init_db.py
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.backend.app.db import engine, init_db  # noqa: E402


async def main() -> None:
    await init_db(engine)
    await engine.dispose()
    print("Database tables are ready.")


if __name__ == "__main__":
    asyncio.run(main())
