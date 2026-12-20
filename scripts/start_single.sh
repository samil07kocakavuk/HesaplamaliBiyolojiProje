#!/bin/sh
set -eu

# Use SINGLE_DATABASE_URL when explicitly set, or preserve an external cloud
# DATABASE_URL (e.g. Neon PostgreSQL on Render). Fall back to embedded /data
# SQLite when unset or pointing at local dev/compose defaults from .env.
if [ -n "${SINGLE_DATABASE_URL:-}" ]; then
  export DATABASE_URL="$SINGLE_DATABASE_URL"
else
  case "${DATABASE_URL:-}" in
    ""|*@localhost*|*@127.0.0.1*|*@db:*|sqlite+aiosqlite:///./*)
      export DATABASE_URL="sqlite+aiosqlite:////data/mediapulse.db"
      ;;
  esac
fi

mkdir -p /data
python scripts/init_db.py
exec uvicorn src.backend.app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
