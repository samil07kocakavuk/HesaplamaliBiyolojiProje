#!/bin/sh
set -eu

# The standalone image owns its SQLite database under /data.
# Use SINGLE_DATABASE_URL only if an external database is explicitly wanted.
export DATABASE_URL="${SINGLE_DATABASE_URL:-sqlite+aiosqlite:////data/mediapulse.db}"
mkdir -p /data
python scripts/init_db.py
exec uvicorn src.backend.app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
